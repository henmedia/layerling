import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import type { WorkplaneShape } from "@/types/layerling";
import { automaticSideCount, roundSideCount } from "@/lib/roundSideCount";

/*
 * Das druckbare Scharnier (print-in-place): zwei Blaetter, die flach
 * aufgeklappt auf der Platte liegen, abwechselnde Knoechel auf der Achse und
 * ein Stift, der mit dem ersten Blatt verwachsen ist und mit Spiel durch die
 * Knoechel des zweiten laeuft. Gedruckt wird es in einem Stueck und bewegt
 * sich danach.
 *
 * Breite ist die Laenge entlang der Achse (x), Tiefe beide Blaetter zusammen
 * (z, Blatt A hinten bei -z, Blatt B vorn bei +z), Hoehe der Durchmesser der
 * Knoechel. Die Blaetter liegen unten (y = 0) mit ihrer Staerke. Knoechel
 * Nummer 0, 2, 4 ... gehoeren zu A, 1, 3 ... zu B; die Zahl ist ungerade, so
 * sitzt A an beiden Enden und haelt den Stift.
 *
 * Damit die Teile nicht verwachsen, hat B um den Stift eine Bohrung mit
 * Spiel, zwischen den Knoecheln bleibt ein Spalt in Spielbreite, und jedes
 * Blatt endet unter den Knoecheln des anderen um das Spiel vor ihnen. Die
 * Blattstaerke ist so begrenzt, dass ein Blatt unter der Bohrung bleibt.
 *
 * Die Blaetter koennen Schraubenloecher tragen, gerade oder oben angesenkt
 * (oben ist die Seite, die beim Zuklappen zum anderen Blatt zeigt), und ihre
 * aeusseren Ecken koennen gerundet sein.
 *
 * Abnehmbar (Fahnenscharnier) hat es zwei Knoechel: Der untere traegt den
 * Stift bis ans Ende, der obere ist eine Huelse, die man nach oben abzieht.
 * Statt Senkungen koennen die Schraubenloecher Sechskant-Taschen fuer Muttern
 * haben, auf beiden Blaettern oder auf B allein.
 *
 * Zum Einschnappen (Discussion #1520) traegt A den Stift wie sonst, die
 * Knoechel von B aber sind offene Klammern: Ihre Bohrung ist oben durch einen
 * Schlitz offen (oben wie bei den Senkungen, die Seite, die beim Zuklappen zu A
 * zeigt), etwas schmaler als der Stift, mit einer Fase als Einfuehrung. Jede
 * Haelfte wird fuer sich flach gedruckt, ohne Stuetzen, und zugeklappt drueckt
 * man B auf den Stift, bis es einrastet; dann dreht es sich frei.
 *
 * Erhoeht liegt Blatt B um Hoehe - 2 Staerken - Spiel ueber der Platte
 * (#1259): Zugeklappt liegt es dann flach auf A, das Spiel dazwischen, und das
 * Scharnier klappt weit ueber die flache Lage hinaus nach unten. Es beginnt
 * weiter aussen, so bleibt das Spiel zu den Knoecheln von A; gedruckt wird es
 * mit Stuetzen darunter.
 *
 * Wie beim Scharnier des Deckels (Discussion #2405) koennen die Bohrungen
 * tropfenfoermig sein: oben eine Spitze mit 45 Grad, so haengt beim flachen
 * Druck nichts durch. Die Spitze zeigt immer nach oben, wie gedruckt wird,
 * auch wenn B aufgeklappt ist, und laesst wie beim Deckel mindestens 0,8 mm
 * Knoechel ueber sich; wo sie hoeher reichen wuerde, beginnt sie tiefer. Ohne
 * Stift kann der eigene Stift (ein Stueck Filament) in den Knoecheln von A
 * fest sitzen, wie im Kasten beim Deckel: Ihre Bohrung ist nur um den Halt
 * groesser als der Stift, so rutscht er nicht heraus, und B dreht sich darauf.
 *
 * Statt zweier Blaetter gibt es auch Finger: Jeder Knoechel traegt seinen
 * eigenen, so breit wie er, und die Finger beider Seiten wechseln sich ab wie
 * zwei Kaemme. Keiner liegt unter einem Knoechel der anderen Seite, so klappt
 * das Scharnier ganz herum; mit Kegeln duerfen die Finger so dick sein wie der
 * Knoechel und liegen zugeklappt in einer Ebene. Die Finger einer Seite haengen
 * nicht aneinander: Sie werden mit dem Modell verbunden, etwa Kasten und Deckel.
 */

export const DEFAULT_HINGE_WIDTH = 40;
export const DEFAULT_HINGE_DEPTH = 40;
export const DEFAULT_HINGE_HEIGHT = 8;
export const DEFAULT_HINGE_KNUCKLES = 5;
export const DEFAULT_HINGE_PIN_DIAMETER = 3;
export const DEFAULT_HINGE_LEAF_THICKNESS = 2;
export const DEFAULT_HINGE_CLEARANCE = 0.4;
export const MIN_HINGE_KNUCKLES = 3;
export const MAX_HINGE_KNUCKLES = 15;
/** With a knuckle width given the count follows it, up to this many. */
export const MAX_HINGE_KNUCKLES_BY_WIDTH = 31;
export const MIN_HINGE_CLEARANCE = 0.1;
export const MAX_HINGE_CLEARANCE = 1;
/** Folded down past lying flat, as far as a full turn from closed. */
export const MIN_HINGE_ANGLE = -180;
export const MAX_HINGE_ANGLE = 180;
export const MIN_HINGE_WIDTH = 1;
export const MIN_HINGE_PIN_DIAMETER = 0.2;
export const MIN_HINGE_LEAF_THICKNESS = 0.4;
const MIN_LEAF = MIN_HINGE_LEAF_THICKNESS;
const MIN_KNUCKLE_LENGTH = 1;
/**
 * What a tiny hinge keeps of a knuckle's length, between bore and outside, and a cone's recess of the knuckle, when the
 * clearance or the cone has to give way: only just more than nothing, so a hinge that was whole keeps its sizes.
 */
const TINY_HINGE_KEEP = 0.001;
/** The cone hinge needs a cone at least this big to hold; knuckles that are too short for it are made fewer. */
const MIN_CONE_RADIUS = 0.8;
/** A wall at least this thick stays in a knuckle between the two recesses. */
const CONE_WALL = 0.4;
export const DEFAULT_HINGE_SCREW_DIAMETER = 3.5;
export const MIN_HINGE_SCREW_DIAMETER = 1;
export const MAX_HINGE_SCREW_DIAMETER = 12;
export const MAX_HINGE_SCREW_HOLES = 6;
/** A screw hole keeps at least this much leaf to the edge, a rounded corner, the knuckles and the next hole. */
const SCREW_WALL = 0.5;
/** A countersink leaves at least this much straight hole below it. */
const MIN_SCREW_SHAFT = 0.2;
/** The exact cutters reach this far past both faces of the leaf, so no face of the cut lies on one of the leaf's. */
const SCREW_OVERCUT = 0.05;
/** A nut's pocket is this much wider across the flats than the nut, so it goes in. */
const NUT_PLAY = 0.3;
/** Under a nut's pocket this much leaf stays; a pocket that would be shallower than MIN_NUT_DEPTH is left out. */
const NUT_FLOOR = 0.6;
const MIN_NUT_DEPTH = 0.4;
export const MAX_HINGE_NUT_WIDTH = 40;
/** A cone reaches this far into its own knuckle, and a recess's cutter this far out of the end face, so no faces lie flush. */
const CONE_OVERCUT = 0.05;
/** The snap hinge: how much narrower the clip's opening is than the pin, in mm (#1520). */
export const DEFAULT_HINGE_SNAP_GRIP = 0.3;
export const MIN_HINGE_SNAP_GRIP = 0.05;
export const MAX_HINGE_SNAP_GRIP = 1.5;
/** The snap clip's lead-in: at the top of the knuckle its 45 degree chamfers are this much wider than the pin each side. */
const SNAP_LEAD_IN = 0.5;
/** Its opening is at least this wide, however small the pin, and its cutters reach this far past the knuckle. */
const MIN_SNAP_OPENING = 0.4;
const SNAP_OVERCUT = 0.05;

/**
 * A piece of filament as the pin sits tight in one part's holes and turns in the other's (#1220): the tight holes are
 * this much larger than the pin per side at least, and usually HINGE_PIN_GRIP_SHARE of the play the turning ones have.
 * The lid's hinge (lidTool), the split bolt's pin (boltSplit) and the hinge shape's tight pin (#2405) share it.
 */
export const HINGE_PIN_GRIP = 0.05;
export const HINGE_PIN_GRIP_SHARE = 0.5;

/** How much larger than a piece of filament the holes it sits tight in are, per side, in mm: never more than the `play`. */
export function filamentPinGrip(play: number) {
  return Math.min(play, Math.max(HINGE_PIN_GRIP, HINGE_PIN_GRIP_SHARE * play));
}

/**
 * How much of a knuckle a teardrop hole leaves above its point, in mm, in the lid's hinge and the hinge shape (#2405):
 * a point that would reach closer is cut flat in the lid's and starts lower in the shape's.
 */
export const HINGE_TEARDROP_WALL = 0.8;

export type HingeStyle = "pin" | "pinless" | "cone" | "liftOff" | "snap";

/**
 * The hinge's style (#907): a printed pin through the knuckles (default), a bore for a pin of one's own ("pinless", which
 * `hingePinless` used to switch on and still does for designs that have it), cones on every other knuckle nesting into the
 * others, lift-off: two knuckles, the lower one carrying the pin to the end, the upper one a sleeve that lifts off it, or
 * snap (#1520): A's knuckles carry the pin and B's are open clips that snap over it, the two halves printed apart.
 */
export function normalizeHingeStyle(value?: string, pinless?: boolean): HingeStyle {
  if (value === "cone" || value === "pinless" || value === "pin" || value === "liftOff" || value === "snap") return value;
  return pinless === true ? "pinless" : "pin";
}

/**
 * How much narrower the snap clip's opening is than the pin, in mm: what the clip's sides give way by as the pin goes in,
 * and what holds it there. At 0.3 the clip of a hinge of the default size bends by about one percent, which PLA and PETG
 * take again and again; more holds tighter and bends further.
 */
export function normalizeHingeSnapGrip(value?: number) {
  return clamp(finite(value, DEFAULT_HINGE_SNAP_GRIP), MIN_HINGE_SNAP_GRIP, MAX_HINGE_SNAP_GRIP);
}

/**
 * What the screw holes are on top: countersunk at 90 degrees, straight, a hexagonal pocket for a nut, or a countersink on
 * leaf A and a nut's pocket on leaf B. Left out, `hingeScrewCountersink` decides, as it did before the nuts.
 */
export type HingeScrewHead = "countersunk" | "straight" | "nut" | "countersunkNut";

export function normalizeHingeScrewHead(value?: string, countersink?: boolean): HingeScrewHead {
  if (value === "countersunk" || value === "straight" || value === "nut" || value === "countersunkNut") return value;
  return countersink === false ? "straight" : "countersunk";
}

/** Across the flats of the nut for a hole this wide, with play: M2 to M8 by the standard sizes, larger ones in proportion. */
export function hingeNutWidthFor(holeDiameter: number) {
  const sizes = [[2.6, 4], [3.2, 5], [3.9, 5.5], [4.9, 7], [5.9, 8], [7, 10], [9, 13]];
  const size = sizes.find(([hole]) => holeDiameter < hole);
  return (size ? size[1] : 1.6 * holeDiameter) + NUT_PLAY;
}

/** A nut's width across the flats in mm; 0 or left out takes it from the hole's diameter. Always wider than the hole. */
export function normalizeHingeNutWidth(value: number | undefined, holeDiameter: number) {
  return Number.isFinite(value) && (value as number) > 0 ? clamp(value as number, holeDiameter + 0.6, MAX_HINGE_NUT_WIDTH) : hingeNutWidthFor(holeDiameter);
}

/** The radial gap that leaves `clearance` between two 45 degree cones measured across the surfaces. */
function coneGap(clearance: number) {
  return clearance * Math.SQRT2;
}

/**
 * The radius of the cone at the root on a knuckle `length` long: the cone is as long as it is wide at the root (45 degrees,
 * which prints without bridges lying flat), it fits the knuckle's round end, and the knuckle that takes two cones keeps a wall.
 */
export function hingeConeRadius(length: number, height: number, clearance: number) {
  const reach = (length - CONE_WALL) / 2 - coneGap(clearance) + clearance;
  // The recess keeps a wall of 0.6 mm round it in the round end of the knuckle.
  const room = height / 2 - 0.6 - (coneGap(clearance) - clearance);
  return Math.max(0, Math.min(room, reach));
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function finite(value: number | undefined, fallback: number) {
  return Number.isFinite(value) ? (value as number) : fallback;
}

export function normalizeHingeClearance(value?: number) {
  return clamp(finite(value, DEFAULT_HINGE_CLEARANCE), MIN_HINGE_CLEARANCE, MAX_HINGE_CLEARANCE);
}

/** How far the second leaf is folded up from lying flat, in degrees: 0 is open, 180 is closed, below 0 folded down. */
export function normalizeHingeAngle(value?: number) {
  return clamp(finite(value, 0), MIN_HINGE_ANGLE, MAX_HINGE_ANGLE);
}

/** An odd count between 3 and 15, fewer when the knuckles would get shorter than 1 mm. */
export function normalizeHingeKnuckles(value: number | undefined, width = DEFAULT_HINGE_WIDTH, clearance = DEFAULT_HINGE_CLEARANCE, max = MAX_HINGE_KNUCKLES) {
  let count = Math.round(finite(value, DEFAULT_HINGE_KNUCKLES));
  if (count % 2 === 0) count += 1;
  count = clamp(count, MIN_HINGE_KNUCKLES, max);
  while (count > MIN_HINGE_KNUCKLES && (width - (count - 1) * clearance) / count < MIN_KNUCKLE_LENGTH) count -= 2;
  return count;
}

/** A knuckle width given in mm: at least 1, or undefined when there is none (0 or less leaves the count to `hingeKnuckles`). */
export function normalizeHingeKnuckleWidth(value?: number) {
  return Number.isFinite(value) && (value as number) > 0 ? Math.max(1, value as number) : undefined;
}

/** The fewest knuckles (odd) that are no wider than `maxWidth`, for a hinge `width` long: what a knuckle width asks for. */
export function hingeKnucklesForWidth(width: number, maxWidth: number, clearance = DEFAULT_HINGE_CLEARANCE) {
  let count = MIN_HINGE_KNUCKLES;
  while (count < MAX_HINGE_KNUCKLES_BY_WIDTH && (width - (count - 1) * clearance) / count > maxWidth) count += 2;
  return normalizeHingeKnuckles(count, width, clearance, MAX_HINGE_KNUCKLES_BY_WIDTH);
}

/** The largest pin diameter that leaves a wall of at least MIN_LEAF around its bore in B's knuckles. */
export function hingeMaxPinDiameter(height: number, clearance = DEFAULT_HINGE_CLEARANCE) {
  const radius = Math.max(0.5, height / 2);
  return Math.max(MIN_HINGE_PIN_DIAMETER, 2 * (radius - clearance - MIN_LEAF));
}

/** The pin keeps a wall of at least 0.4 mm around its bore in B's knuckles. */
export function normalizeHingePinDiameter(value: number | undefined, height: number, clearance = DEFAULT_HINGE_CLEARANCE) {
  const max = hingeMaxPinDiameter(height, clearance);
  return clamp(finite(value, Math.min(DEFAULT_HINGE_PIN_DIAMETER, height * 0.4)), Math.min(MIN_HINGE_PIN_DIAMETER, max), max);
}

/** The largest leaf thickness that stays below B's bore (or within the knuckle for cone / raised leaves). */
export function hingeMaxLeafThickness(height: number, pinDiameter: number, clearance = DEFAULT_HINGE_CLEARANCE, style: HingeStyle = "pin", raised = false) {
  const radius = Math.max(0.5, height / 2);
  const base = style === "cone" ? Math.max(0.1, height) : Math.max(0.1, radius - pinDiameter / 2 - clearance);
  return raised ? Math.min(base, Math.max(0.1, (height - clearance) / 2)) : base;
}

/**
 * A leaf stays below B's bore: no thicker than the knuckle's radius less bore radius. The cone hinge has no bore, so its
 * leaf may be as thick as the whole knuckle: flush with it (#907).
 */
export function normalizeHingeLeafThickness(value: number | undefined, height: number, pinDiameter: number, clearance = DEFAULT_HINGE_CLEARANCE, style: HingeStyle = "pin") {
  const max = hingeMaxLeafThickness(height, pinDiameter, clearance, style);
  return clamp(finite(value, DEFAULT_HINGE_LEAF_THICKNESS), Math.min(MIN_LEAF, max), max);
}

/**
 * How far from the axis a leaf from `low` to `high` above the plate ends beside the other part's knuckle, so that the
 * clearance holds: where its corner nearest the axis's level comes closest to the round knuckle, or, for a leaf across that
 * level, its edge level with the axis.
 */
function leafReach(radius: number, low: number, high: number, clearance: number) {
  const level = Math.max(0, low - radius, radius - high);
  return Math.sqrt((radius + clearance) * (radius + clearance) - level * level);
}

/** The depth below which a leaf would not reach past the other part's knuckles; `lift`: B's leaf raised by it (see hingePlan). */
export function minimumHingeDepth(height: number, leaf: number, clearance: number, lift = 0) {
  return 2 * (leafReach(height / 2, lift, lift + leaf, clearance) + 0.5);
}

/**
 * The largest cone radius on knuckles `length` long: at least 0.3 where the knuckle takes it, but the recess round it
 * (as much wider and deeper than the cone as the gap is wider than the clearance) stays inside the knuckle's round end
 * and short of the middle, where the recess from the other end comes; deeper, the two met and came out the far side
 * (Antigravity, 04.12.2026).
 */
function largestHingeCone(length: number, height: number, clearance: number) {
  const recessExtra = coneGap(clearance) - clearance;
  return Math.min(Math.max(0.3, hingeConeRadius(length, height, clearance)), length / 2 - recessExtra - TINY_HINGE_KEEP, height / 2 - recessExtra - TINY_HINGE_KEEP);
}

/** The largest cone diameter that fits knuckles `length` long on a hinge `height` high, for the size field. */
export function hingeLargestConeSize(length: number, height: number, clearance: number) {
  return 2 * Math.max(0, largestHingeCone(length, height, clearance));
}

export type HingeLeafStyle = "plate" | "fingers" | "raised";

/**
 * The leaves as one plate each (default), as fingers: each knuckle carries its own, the two sides' alternating like two
 * combs, or with B's plate raised (#1259): closed, it lies flat on A's.
 */
export function normalizeHingeLeafStyle(value?: string): HingeLeafStyle {
  return value === "fingers" || value === "raised" ? value : "plate";
}

/** How many screw holes each leaf gets along the axis: 0 (none) to 6. */
export function normalizeHingeScrewHoles(value?: number) {
  return Math.round(clamp(finite(value, 0), 0, MAX_HINGE_SCREW_HOLES));
}

export function normalizeHingeScrewDiameter(value?: number) {
  return clamp(finite(value, DEFAULT_HINGE_SCREW_DIAMETER), MIN_HINGE_SCREW_DIAMETER, MAX_HINGE_SCREW_DIAMETER);
}

/** The largest radius for the leaves' (or fingers') outer corners: as deep as a leaf reaches past the knuckles, half its length (`width`). */
export function hingeLargestCornerRadius(width: number, depth: number, leafStart: number) {
  return Math.max(0, Math.min(depth / 2 - leafStart, width / 2) - 0.05);
}

/**
 * Where the screw holes go: `xs` along the axis, `z` their distance from it (A's at -z, B's at +z). Each keeps a wall to
 * the leaf's edge, its rounded corner, the knuckles and the next hole. Where fewer fit, there are fewer, and none on a
 * leaf too small for one. Without a spacing they share the length evenly; without a distance across they sit in the
 * middle of the leaf beside the knuckles.
 */
function screwHolePlaces(count: number, width: number, half: number, leafStart: number, corner: number, head: number, spacing: number, across: number) {
  const keep = head + SCREW_WALL;
  const near = leafStart + keep;
  const far = half - keep;
  if (count < 1 || far < near || width / 2 < keep) return { z: 0, xs: [] as number[] };
  const z = across > 0 ? clamp(across / 2, near, far) : (near + far) / 2;
  // Beside a rounded corner a hole keeps its wall to the arc as well.
  let reach = width / 2 - keep;
  const arcZ = half - corner;
  if (corner > keep && z > arcZ) reach = Math.min(reach, width / 2 - corner + Math.sqrt(Math.max(0, (corner - keep) ** 2 - (z - arcZ) ** 2)));
  const gap = 2 * head + SCREW_WALL;
  for (let n = count; n >= 1; n -= 1) {
    const step = n === 1 ? 0 : spacing > 0 ? Math.min(Math.max(spacing, gap), (2 * reach) / (n - 1)) : width / n;
    const xs = Array.from({ length: n }, (_, k) => clamp((k - (n - 1) / 2) * step, -reach, reach));
    if (xs.every((x, k) => k === 0 || x - xs[k - 1] >= gap - 1e-9)) return { z, xs };
  }
  return { z, xs: [] as number[] };
}

export type HingeShapeFields = Pick<WorkplaneShape, "width" | "height"> & {
  depth?: number;
  hingeKnuckles?: number;
  /** The knuckles are at most this wide and their number follows it. */
  hingeKnuckleWidth?: number;
  hingePinDiameter?: number;
  hingeLeafThickness?: number;
  hingeClearance?: number;
  /** No printed pin: the bore runs through every knuckle, for a pin of one's own. */
  hingePinless?: boolean;
  /** "pin" (default), "pinless" (a bore for a pin of one's own), "cone" (cones on every other knuckle nesting into the others), "liftOff" (two knuckles, the upper one lifts off the pin) or "snap" (B's knuckles are clips that snap over the pin). */
  hingeStyle?: string;
  /** The cone hinge: the diameter of a cone where it grows from its knuckle, in mm; left out, the largest that fits. */
  hingeConeSize?: number;
  /** The snap hinge: how much narrower the clip's opening is than the pin, in mm; left out, 0.3. */
  hingeSnapGrip?: number;
  /** Part B folded up about the pin's axis, in degrees (0 = lying flat, 180 = closed, below 0 folded down). */
  hingeAngle?: number;
  /** Screw holes in each leaf along the axis; 0 or left out, none. */
  hingeScrewHoles?: number;
  /** The screw holes' diameter in mm. */
  hingeScrewDiameter?: number;
  /** From one screw hole's middle to the next along the axis, in mm; left out, they share the length evenly. */
  hingeScrewSpacing?: number;
  /** From the hole in one leaf to the hole in the other, across the axis, in mm; left out, each in the middle of its leaf. */
  hingeScrewAcross?: number;
  /** false: straight holes; otherwise countersunk at 90 degrees on the top, the side that faces the other leaf when closed. */
  hingeScrewCountersink?: boolean;
  /** What the holes are on top (see HingeScrewHead); left out, `hingeScrewCountersink` decides. */
  hingeScrewHead?: string;
  /** A nut's width across the flats in mm, for the nut's pockets; 0 or left out, from the hole's diameter. */
  hingeNutWidth?: number;
  /** The leaves' four outer corners rounded with this radius in mm; with fingers, each finger's two. */
  hingeCornerRadius?: number;
  /**
   * "plate" (default): a leaf each side; "fingers": each knuckle carries its own finger, the two sides' alternating. No
   * screw holes on fingers. "raised": B's plate lifted so that it closes flat on A's.
   */
  hingeLeafStyle?: string;
  /** The bores have a point on top at 45 degrees, so they do not droop when printed (#2405); not for cones or clips. */
  hingeTeardrop?: boolean;
  /** Without a printed pin: A's bores only the grip larger than the pin, so a piece of filament sits tight in them (#2405). */
  hingePinTight?: boolean;
  sides?: number;
};

/** Everything the body is built from, in the shape's own frame (x along the axis, y up from 0, z across). */
export function hingePlan(shape: HingeShapeFields) {
  const width = Math.max(MIN_HINGE_WIDTH, shape.width);
  const height = Math.max(1, shape.height);
  const radius = height / 2;
  // A tiny hinge with a large clearance had knuckles of no length or less, and a bore wider than its knuckle, an open
  // body (Antigravity, 04.12.2026, measured: a 1 mm wide hinge from 0.5 mm clearance, one 1-1.5 mm high from 0.35 mm).
  // The clearance is held below where that starts; a hinge that was whole keeps its clearance.
  const askedStyle = normalizeHingeStyle(shape.hingeStyle, shape.hingePinless);
  const fewestKnuckles = askedStyle === "liftOff" ? 2 : MIN_HINGE_KNUCKLES;
  // A cone hinge has no bore, but its recess is wider and deeper than the cone by (sqrt 2 - 1) times the clearance: that
  // has to leave a cone, however small, inside the knuckle's round end and short of its middle (see largestHingeCone).
  const recessGrowth = Math.SQRT2 - 1;
  // A multiple of four puts a corner exactly at the bottom of every circle.
  const sides = Math.max(16, Math.ceil(roundSideCount(shape.sides, height, height) / 4) * 4);
  const boreRoom = askedStyle === "cone"
    ? Math.min((radius - 2 * TINY_HINGE_KEEP) / recessGrowth, (width / (2 * fewestKnuckles) - 2 * TINY_HINGE_KEEP) / ((fewestKnuckles - 1) / (2 * fewestKnuckles) + recessGrowth))
    : (askedStyle === "snap" ? radius * Math.cos(Math.PI / sides) : radius) - 0.1 - TINY_HINGE_KEEP;
  const clearance = Math.max(MIN_HINGE_CLEARANCE, Math.min(normalizeHingeClearance(shape.hingeClearance), (width - fewestKnuckles * TINY_HINGE_KEEP) / (fewestKnuckles - 1), boreRoom));
  const pinDiameter = normalizeHingePinDiameter(shape.hingePinDiameter, height, clearance);
  const pinRadius = pinDiameter / 2;
  const boreRadius = pinRadius + clearance;
  const style = normalizeHingeStyle(shape.hingeStyle, shape.hingePinless);
  const leafStyle = normalizeHingeLeafStyle(shape.hingeLeafStyle);
  const asked = normalizeHingeLeafThickness(shape.hingeLeafThickness, height, pinDiameter, clearance, style);
  // A raised leaf B lies on A's when closed, the clearance between, so both leaves and the clearance fit within the
  // knuckle: a thicker leaf (a cone hinge's may be as thick as the knuckle) is made thinner, and a knuckle too small for
  // two leaves keeps both on the plate. A lift of a rounding error is none, or B's knuckle would tear open.
  const most = (height - clearance) / 2;
  // The snap clip's opening: narrower than the pin by the grip, but never closed (a pin of a few tenths keeps a slit narrower
  // than itself). Its chamfers run from the top of the knuckle down to where the opening is the pin and the lead-in wider
  // each side; they stop short of the bore, and where the bore comes too near the top there is none.
  const snap = style === "snap";
  const snapGrip = normalizeHingeSnapGrip(shape.hingeSnapGrip);
  const snapHalf = Math.max(pinRadius - snapGrip / 2, Math.min(MIN_SNAP_OPENING / 2, pinRadius / 2));
  const snapRoom = radius - Math.sqrt(boreRadius * boreRadius - snapHalf * snapHalf) - 0.2;
  const snapLeadIn = snap ? Math.max(0, Math.min(pinRadius - snapHalf + SNAP_LEAD_IN, snapRoom)) : 0;
  // A raised leaf B joins its clip near the top: it has to join below the opening and its lead-in, with a little to spare,
  // or the opening would cut the clip off its leaf. Where it would, B's leaf stays on the plate.
  const snapReach = snapHalf + 0.2 < radius ? radius + Math.sqrt(radius * radius - (snapHalf + 0.2) ** 2) - snapLeadIn : 0;
  const snapLets = !snap || height - Math.min(asked, most) - clearance <= snapReach;
  const raised = leafStyle === "raised" && most >= MIN_LEAF && snapLets;
  const leaf = raised ? Math.min(asked, most) : asked;
  const above = height - 2 * leaf - clearance;
  const lift = raised && above > 1e-6 ? above : 0;
  const knuckleWidth = normalizeHingeKnuckleWidth(shape.hingeKnuckleWidth);
  // A lift-off hinge has two knuckles: the lower one with the pin, the upper one that comes off it.
  let knuckles = style === "liftOff" ? 2 : knuckleWidth ? hingeKnucklesForWidth(width, knuckleWidth, clearance) : normalizeHingeKnuckles(shape.hingeKnuckles, width, clearance);
  const lengthFor = (count: number) => (width - (count - 1) * clearance) / count;
  // Knuckles too short to carry a cone are made fewer, the way ones shorter than 1 mm are.
  if (style === "cone") while (knuckles > MIN_HINGE_KNUCKLES && hingeConeRadius(lengthFor(knuckles), height, clearance) < MIN_CONE_RADIUS) knuckles -= 2;
  const knuckleLength = lengthFor(knuckles);
  const largestCone = largestHingeCone(knuckleLength, height, clearance);
  const coneRadius = style === "cone"
    ? Number.isFinite(shape.hingeConeSize) && (shape.hingeConeSize as number) > 0 ? clamp((shape.hingeConeSize as number) / 2, 0.3, largestCone) : largestCone
    : 0;
  const gap = coneGap(clearance);
  // The recess takes the cone with the gap all round: its opening where the knuckles meet, and how deep it goes into the knuckle.
  const recessRadius = coneRadius - clearance + gap;
  const recessDepth = coneRadius + gap - clearance;
  // Where the top of a leaf meets the knuckle's outside, and where the other leaf may end.
  const chord = Math.sqrt(Math.max(0, radius * radius - (radius - leaf) * (radius - leaf)));
  // The leaf's top corner is where it comes closest to the round knuckle:
  // the clearance has to hold there, not just level with the leaf.
  const leafStart = leafReach(radius, 0, leaf, clearance);
  // B's leaf comes at least as near the axis's level as A's, so it starts as far out or further: the screw holes, which
  // lie alike on both leaves, keep their wall to B's start.
  const leafStartB = leafReach(radius, lift, lift + leaf, clearance);
  // Each leaf keeps at least half a millimetre beyond the other's knuckles.
  const depth = Math.max(minimumHingeDepth(height, leaf, clearance, lift), shape.depth ?? shape.width);
  const segments = Array.from({ length: knuckles }, (_, index) => {
    const x0 = -width / 2 + index * (knuckleLength + clearance);
    // The last knuckle ends on the hinge's own end, where the cap and the leaf end: summed up it could miss that by a
    // rounding grain, and the seam came apart for a welder that compares coordinates exactly (Antigravity, 04.12.2026).
    return { x0, x1: index === knuckles - 1 ? width / 2 : x0 + knuckleLength, owner: index % 2 === 0 ? "a" as const : "b" as const };
  });
  const pinless = style === "pinless";
  const angle = normalizeHingeAngle(shape.hingeAngle);
  const fingers = leafStyle === "fingers";
  const cornerRadius = clamp(finite(shape.hingeCornerRadius, 0), 0, hingeLargestCornerRadius(fingers ? knuckleLength : width, depth, leafStartB));
  // A countersink at 90 degrees is as deep as it widens; it leaves some straight hole, and one too shallow to hold a head is left out.
  const screwRadius = normalizeHingeScrewDiameter(shape.hingeScrewDiameter) / 2;
  const screwHead = normalizeHingeScrewHead(shape.hingeScrewHead, shape.hingeScrewCountersink);
  const sink = screwHead === "countersunk" || screwHead === "countersunkNut" ? Math.min(screwRadius, leaf - MIN_SCREW_SHAFT) : 0;
  const screwSink = sink >= Math.max(0.15, 0.08 * screwRadius) ? sink : 0;
  const screwHeadRadius = screwRadius + screwSink;
  // A nut's pocket is as deep as a nut is high, about half its width, but leaves a floor under it; too shallow, it is left out.
  const nutWidth = normalizeHingeNutWidth(shape.hingeNutWidth, 2 * screwRadius);
  const pocket = Math.min(0.5 * nutWidth + 0.3, leaf - NUT_FLOOR);
  const nutDepth = (screwHead === "nut" || screwHead === "countersunkNut") && pocket >= MIN_NUT_DEPTH ? pocket : 0;
  const nutRadius = nutWidth / Math.sqrt(3);
  const top = (wanted: "countersunk" | "straight" | "nut"): "countersunk" | "straight" | "nut" => wanted === "countersunk" && screwSink > 0 ? wanted : wanted === "nut" && nutDepth > 0 ? wanted : "straight";
  const screwTops = {
    a: top(screwHead === "nut" ? "nut" : screwHead === "straight" ? "straight" : "countersunk"),
    b: top(screwHead === "countersunk" ? "countersunk" : screwHead === "straight" ? "straight" : "nut"),
  };
  // The holes lie alike on both leaves, so they keep their walls by the wider top of the two.
  const footprint = Math.max(...[screwTops.a, screwTops.b].map((kind) => (kind === "countersunk" ? screwHeadRadius : kind === "nut" ? nutRadius : screwRadius)));
  const screws = screwHolePlaces(fingers ? 0 : normalizeHingeScrewHoles(shape.hingeScrewHoles), width, depth / 2, leafStartB, cornerRadius, footprint, finite(shape.hingeScrewSpacing, 0), finite(shape.hingeScrewAcross, 0));
  // Without a printed pin, A's knuckles can hold the pin of one's own tight, as the box's do on the lid's hinge (#2405).
  const pinTight = pinless && shape.hingePinTight === true;
  const boreRadiusA = pinTight ? pinRadius + filamentPinGrip(clearance) : boreRadius;
  // A teardrop bore's point, from the axis: as high as a 45 degree point on the round reaches, but leaving
  // HINGE_TEARDROP_WALL of the knuckle above it; no lower than the round. 0 for none: a cone has no bore, a clip is open on top.
  const teardrop = shape.hingeTeardrop === true && style !== "cone" && style !== "snap";
  const tipFor = (bore: number) => (teardrop ? Math.max(bore, Math.min(bore * Math.SQRT2, radius - HINGE_TEARDROP_WALL)) : 0);
  return {
    width, depth, height, radius, clearance, pinless, pinTight, boreRadiusA, teardrop, tipB: tipFor(boreRadius), tipA: tipFor(boreRadiusA), angle, style, snapGrip, snapHalf, snapLeadIn, coneRadius, recessRadius, recessDepth, pinRadius, boreRadius, leaf, raised, lift, knuckles, knuckleLength, chord, leafStart, leafStartB, segments, sides,
    fingers, cornerRadius, screwRadius, screwSink, screwHeadRadius, screwHead, screwTops, nutWidth, nutDepth, nutRadius, screwZ: screws.z, screwXs: screws.xs,
  };
}

/**
 * The leaves, each a plate on one side (-1 for A, 1 for B) from x0 to x1, and where its own knuckles stand on it (`joins`):
 * one along the whole length each side, or with fingers one under every knuckle, as wide as it.
 */
export function hingeLeaves(plan: HingePlan) {
  type Leaf = { side: 1 | -1; x0: number; x1: number; joins: Array<[number, number]> };
  const own = (owner: "a" | "b") => plan.segments.filter((segment) => segment.owner === owner);
  if (plan.fingers) return plan.segments.map((segment): Leaf => ({ side: segment.owner === "a" ? -1 : 1, x0: segment.x0, x1: segment.x1, joins: [[segment.x0, segment.x1]] }));
  return (["a", "b"] as const).map((owner): Leaf => ({ side: owner === "a" ? -1 : 1, x0: -plan.width / 2, x1: plan.width / 2, joins: own(owner).map((segment): [number, number] => [segment.x0, segment.x1]) }));
}

export type HingePlan = ReturnType<typeof hingePlan>;

/**
 * How far a negative-angle hinge's folded leaf dips below y = 0 in local coordinates, and therefore how much
 * `putGeometryOnBase` and `bufferGeometryToMeshData` lift the mesh before mirror/rotation/elevation. Zero for flat and
 * positive-angle hinges (leaf A and the knuckles rest on y = 0).
 */
export function hingeBaseOffset(plan: HingePlan): number {
  if (plan.angle >= 0) return 0;
  const turn = (plan.angle * Math.PI) / 180;
  const sin = Math.sin(turn);
  const cos = Math.cos(turn);
  const half = plan.depth / 2;
  let minY = 0;
  for (const y of [plan.lift, plan.lift + plan.leaf]) {
    const dy = y - plan.radius;
    for (const z of [0, half]) {
      const rotated = plan.radius + dy * cos + z * sin;
      if (rotated < minY) minY = rotated;
    }
  }
  return minY < -1e-6 ? -minY : 0;
}

type P = { u: number; v: number };

function circle(plan: HingePlan, r: number): P[] {
  return Array.from({ length: plan.sides }, (_, k) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * k) / plan.sides;
    return { u: r * Math.cos(angle), v: plan.radius + r * Math.sin(angle) };
  });
}

/**
 * A bore of radius `r` about the axis, counter-clockwise from the bottom as `circle`; with a point `tip` above the axis
 * (more than `r`), a teardrop (#2405): the round, and above it a square standing on its corner, its sides at 45 degrees
 * and as long as the radius, its top corner the point. With the point as high as `r` times the square root of 2 the
 * sides touch the round; lower, they meet it a little above where they would touch. `turn` (radians) turns it about the
 * axis, so that B's point stays on top when B is folded up.
 */
function bore(plan: HingePlan, r: number, tip: number, turn = 0): P[] {
  const round = circle(plan, r);
  let points = round;
  if (tip > r + 1e-6) {
    // Where the sides meet the round: r (sin a + cos a) = tip on the right, a between 45 and 90 degrees.
    const meet = (3 * Math.PI) / 4 - Math.asin(Math.min(1, tip / (r * Math.SQRT2)));
    const angleOf = (k: number) => -Math.PI / 2 + (2 * Math.PI * k) / plan.sides;
    const at = (angle: number): P => ({ u: r * Math.cos(angle), v: plan.radius + r * Math.sin(angle) });
    const below = round.filter((_, k) => angleOf(k) < meet - 1e-9);
    const after = round.filter((_, k) => angleOf(k) > Math.PI - meet + 1e-9);
    points = [...below, at(meet), { u: 0, v: plan.radius + tip }, at(Math.PI - meet), ...after];
  }
  if (!turn) return points;
  const sin = Math.sin(turn), cos = Math.cos(turn);
  return points.map((p) => {
    const dv = p.v - plan.radius;
    return { u: -dv * sin + p.u * cos, v: plan.radius + dv * cos + p.u * sin };
  });
}

/** The knuckle's outside from angle `from` to `to` (radians, increasing), its corners in between. */
function arc(plan: HingePlan, from: number, to: number): P[] {
  const points: P[] = [];
  for (let k = 0; k <= plan.sides * 2; k += 1) {
    const angle = -Math.PI / 2 + (2 * Math.PI * k) / plan.sides;
    if (angle > from + 1e-9 && angle < to - 1e-9) points.push({ u: plan.radius * Math.cos(angle), v: plan.radius + plan.radius * Math.sin(angle) });
  }
  return points;
}

/** Where the segment p-q crosses r-s: the share `t` along p-q and `s` along r-s, or null when they do not cross. */
function crossing(p: P, q: P, r: P, s: P) {
  const du = q.u - p.u, dv = q.v - p.v, eu = s.u - r.u, ev = s.v - r.v;
  const det = du * ev - dv * eu;
  if (Math.abs(det) < 1e-12) return null;
  const t = ((r.u - p.u) * ev - (r.v - p.v) * eu) / det;
  const k = ((r.u - p.u) * dv - (r.v - p.v) * du) / det;
  return t >= 0 && t <= 1 && k >= 0 && k < 1 ? { t, k } : null;
}

/**
 * The snap hinge's clip: B's knuckle section `knuckle` (as bKnuckle, from the leaf's top round to its bottom) with its bore
 * opened up through the top. The opening is a slot `snapHalf` either side of the axis from the bore up, its mouth
 * chamfered at 45 degrees from `snapLeadIn` below the top; the cut follows that line from beyond the knuckle on the right
 * down the slot, round the bore underneath and up and out on the left. Where it first crosses the knuckle's outline and
 * where it last does, it takes the outline's place, so the loop still starts and ends at the leaf.
 */
function snapClip(plan: HingePlan, knuckle: P[]): P[] {
  const { radius, boreRadius, snapHalf: h, snapLeadIn: c } = plan;
  const top = 2 * radius;
  const lip = Math.sqrt(boreRadius * boreRadius - h * h);
  // The bore's corners from the right side of the slot clockwise round to the left side, the long way.
  const from = Math.atan2(lip, h);
  const bore = Array.from({ length: plan.sides }, (_, k) => {
    let angle = -Math.PI / 2 + (2 * Math.PI * k) / plan.sides;
    while (angle > from) angle -= 2 * Math.PI;
    while (angle <= from - 2 * Math.PI) angle += 2 * Math.PI;
    return angle;
  })
    .filter((angle) => angle < from - 1e-9 && angle > -Math.PI - from + 1e-9)
    .sort((p, q) => q - p)
    .map((angle) => ({ u: boreRadius * Math.cos(angle), v: radius + boreRadius * Math.sin(angle) }));
  const cut: P[] = [
    { u: h + c + 1, v: top + 1 },
    { u: h, v: top - c },
    { u: h, v: radius + lip },
    ...bore,
    { u: -h, v: radius + lip },
    { u: -h, v: top - c },
    { u: -h - c - 1, v: top + 1 },
  ];
  const hits: Array<{ along: number; edge: number; at: P }> = [];
  for (let n = 0; n + 1 < cut.length; n += 1) {
    knuckle.forEach((p, edge) => {
      const hit = crossing(cut[n], cut[n + 1], p, knuckle[(edge + 1) % knuckle.length]);
      if (hit) hits.push({ along: n + hit.t, edge, at: { u: cut[n].u + hit.t * (cut[n + 1].u - cut[n].u), v: cut[n].v + hit.t * (cut[n + 1].v - cut[n].v) } });
    });
  }
  if (hits.length < 2) return knuckle;
  hits.sort((p, q) => p.along - q.along);
  const enter = hits[0], leave = hits[hits.length - 1];
  if (enter.edge > leave.edge) return knuckle;
  const loop = [
    ...knuckle.slice(0, enter.edge + 1),
    enter.at,
    ...cut.slice(Math.floor(enter.along) + 1, Math.floor(leave.along) + 1),
    leave.at,
    ...knuckle.slice(leave.edge + 1),
  ];
  // A crossing on a corner of the outline or the cut would repeat that corner.
  return loop.filter((p, n) => n === 0 || Math.hypot(p.u - loop[n - 1].u, p.v - loop[n - 1].v) > 1e-9);
}

/** The sections every body is made of, counter-clockwise in (u = z, v = y). */
export function hingeSections(plan: HingePlan) {
  const { depth, leaf, chord, leafStart: e, leafStartB: eB, lift } = plan;
  const half = depth / 2;
  // Where a leaf's face at height v meets the knuckle on +z. B's arc runs round the knuckle from where its leaf's top
  // meets it to where its bottom does; not raised, the bottom meets it at the bottom and the top where A's does.
  const meet = (v: number) => {
    const level = v - plan.radius;
    return { angle: Math.asin(level / plan.radius), at: { u: Math.sqrt(Math.max(0, plan.radius * plan.radius - level * level)), v } };
  };
  const right = meet(leaf).angle; // where a leaf top meets the knuckle on +z
  const left = Math.PI - right;
  const bottom = { u: 0, v: 0 };
  const arcA = arc(plan, -Math.PI / 2, left);
  const low = meet(lift), high = meet(lift + leaf);
  const arcB = arc(plan, high.angle, low.angle + 2 * Math.PI);
  const bKnuckle = [{ u: eB, v: lift + leaf }, high.at, ...arcB, low.at, { u: eB, v: lift }];
  return {
    // A's knuckle with its leaf, the pin inside it.
    aFull: [{ u: -half, v: 0 }, { u: -e, v: 0 }, bottom, ...arcA, { u: -chord, v: leaf }, { u: -e, v: leaf }, { u: -half, v: leaf }],
    aCap: [{ u: -e, v: 0 }, bottom, ...arcA, { u: -chord, v: leaf }, { u: -e, v: leaf }],
    aLeaf: [{ u: -half, v: 0 }, { u: -e, v: 0 }, { u: -e, v: leaf }, { u: -half, v: leaf }],
    pin: circle(plan, plan.pinRadius),
    coneBase: circle(plan, plan.coneRadius),
    recess: circle(plan, plan.recessRadius),
    bFull: [low.at, { u: eB, v: lift }, { u: half, v: lift }, { u: half, v: lift + leaf }, { u: eB, v: lift + leaf }, high.at, ...arcB],
    bCap: [low.at, { u: eB, v: lift }, { u: eB, v: lift + leaf }, high.at, ...arcB],
    // B's knuckle as bCap, starting so that the side towards the leaf (u = eB) closes the loop, as aCap's does.
    bKnuckle,
    // The snap hinge's B: its knuckle as a clip open at the top, the same way round.
    clip: plan.style === "snap" ? snapClip(plan, bKnuckle) : bKnuckle,
    bLeaf: [{ u: eB, v: lift }, { u: half, v: lift }, { u: half, v: lift + leaf }, { u: eB, v: lift + leaf }],
    bore: bore(plan, plan.boreRadius, plan.tipB),
    // A pinless hinge's bore through A's knuckles: tight round the pin with `hingePinTight` (#2405).
    boreA: bore(plan, plan.boreRadiusA, plan.tipA),
    // B's bore turned back by its opening angle, so that its point is on top again once B is folded up (#2405).
    boreB: bore(plan, plan.boreRadius, plan.tipB, plan.tipB ? -(plan.angle * Math.PI) / 180 : 0),
  };
}

type Vec3 = [number, number, number];

/** A leaf's outline seen from above, in (x, w) with w the distance from the axis, counter-clockwise. */
type Q = { x: number; w: number };

/**
 * A leaf's outline from x0 to x1: along the axis at the leaf's start (w = `e`, with a point at each of `breaks`),
 * out at both ends and along the outer edge, its two outer corners rounded.
 */
function leafOutline(plan: HingePlan, x0: number, x1: number, breaks: number[], e: number): Q[] {
  const { cornerRadius: r } = plan;
  const half = plan.depth / 2;
  const points: Q[] = [{ x: x0, w: e }];
  [...new Set(breaks)].filter((x) => x > x0 + 1e-9 && x < x1 - 1e-9).sort((p, q) => p - q).forEach((x) => points.push({ x, w: e }));
  points.push({ x: x1, w: e });
  if (r <= 0) return [...points, { x: x1, w: half }, { x: x0, w: half }];
  const steps = Math.max(2, Math.ceil(automaticSideCount(2 * r, 2 * r) / 4));
  const corner = (cx: number, from: number) => {
    for (let k = 0; k <= steps; k += 1) {
      const angle = from + (Math.PI / 2) * (k / steps);
      points.push({ x: cx + r * Math.cos(angle), w: half - r + r * Math.sin(angle) });
    }
  };
  corner(x1 - r, 0);
  corner(x0 + r, Math.PI / 2);
  return points;
}

/**
 * The display body: both parts as closed, watertight triangle meshes. The
 * knuckles are built in slices along the axis: each slice is a section pushed
 * from x0 to x1; where the section changes, the cap between them is the part
 * that ends. Each leaf is a plate over its outline, holes and all, open along
 * the axis where its own knuckles stand on it.
 */
export function hingeTriangles(shape: HingeShapeFields) {
  const plan = hingePlan(shape);
  const s = hingeSections(plan);
  const triangles: Vec3[][] = [];
  const at = (x: number, p: P): Vec3 => [x, p.v, p.u];
  const push = (a: Vec3, b: Vec3, c: Vec3, want: Vec3) => {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
    triangles.push(n[0] * want[0] + n[1] * want[1] + n[2] * want[2] >= 0 ? [a, b, c] : [a, c, b]);
  };
  // `open`: the loop's last side (back to its first point) is left out, where a leaf joins the knuckle.
  const walls = (loop: P[], x0: number, x1: number, inward = false, open = false) => {
    loop.forEach((p, i) => {
      if (open && i === loop.length - 1) return;
      const q = loop[(i + 1) % loop.length];
      const du = q.u - p.u;
      const dv = q.v - p.v;
      const sign = inward ? -1 : 1;
      const want: Vec3 = [0, -du * sign, dv * sign];
      push(at(x0, p), at(x1, p), at(x1, q), want);
      push(at(x0, p), at(x1, q), at(x0, q), want);
    });
  };
  // A cone from the ring `r` at `x` to its point at `apexX`: the body's own (solid) or a recess in a knuckle (the other way round).
  const cone = (x: number, r: number, apexX: number, solid: boolean) => {
    const axis = at(apexX, { u: 0, v: plan.radius });
    const toward = Math.sign(apexX - x) * (solid ? 1 : -1);
    const sign = solid ? 1 : -1;
    for (let k = 0; k < plan.sides; k += 1) {
      const a0 = -Math.PI / 2 + (2 * Math.PI * k) / plan.sides;
      // The last side ends on the first one's angle, not on a full turn: that differs by a rounding grain, and the rim
      // came apart there for a welder that compares coordinates exactly (Antigravity, 04.12.2026).
      const a1 = -Math.PI / 2 + (2 * Math.PI * ((k + 1) % plan.sides)) / plan.sides;
      const end = -Math.PI / 2 + (2 * Math.PI * (k + 1)) / plan.sides;
      const p: P = { u: r * Math.cos(a0), v: plan.radius + r * Math.sin(a0) };
      const q: P = { u: r * Math.cos(a1), v: plan.radius + r * Math.sin(a1) };
      const mid = (a0 + end) / 2;
      push(at(x, p), at(x, q), axis, [toward, sign * Math.sin(mid), sign * Math.cos(mid)]);
    }
  };
  const cap = (outer: P[], holes: P[][], x: number, direction: 1 | -1) => {
    const contour = outer.map((p) => new THREE.Vector2(p.u, p.v));
    const holeVectors = holes.map((hole) => hole.map((p) => new THREE.Vector2(p.u, p.v)));
    const all = [...outer, ...holes.flat()];
    THREE.ShapeUtils.triangulateShape(contour, holeVectors).forEach(([a, b, c]) => push(at(x, all[a]), at(x, all[b]), at(x, all[c]), [direction, 0, 0]));
  };
  const left = -plan.width / 2;
  const rightEnd = plan.width / 2;

  /**
   * A leaf or finger (`side` -1 for A, 1 for B, from x0 to x1): a plate from y = 0 up by its thickness over its outline,
   * B's raised leaf from its lift, with the screw holes through it, countersunk on top. Along the axis it is open where
   * its own knuckles (`joins`) stand on it: their sections close it there. The top and bottom are triangulated over the outline, which leaves out
   * points on a straight side; a triangle that passes such a point is split there, so the plate meets its walls and the
   * knuckles without gaps.
   */
  const plate = ({ side, x0, x1, joins }: ReturnType<typeof hingeLeaves>[number]) => {
    const start = side < 0 ? plan.leafStart : plan.leafStartB;
    const bottom = side < 0 ? 0 : plan.lift, top = bottom + plan.leaf;
    const outline = leafOutline(plan, x0, x1, joins.flat(), start);
    const p3 = (q: Q, y: number): Vec3 => [q.x, y, side * q.w];
    const sides = automaticSideCount(2 * plan.screwHeadRadius, 2 * plan.screwHeadRadius);
    const ring = (x: number, r: number): Q[] => Array.from({ length: sides }, (_, k) => ({ x: x + r * Math.cos((2 * Math.PI * k) / sides), w: plan.screwZ + r * Math.sin((2 * Math.PI * k) / sides) }));
    // A nut's pocket: a hexagon with a corner towards the leaf's edge and the axis, as the polygon shape lies (its flats across the axis).
    const hexagon = (x: number): Q[] => Array.from({ length: 6 }, (_, k) => ({ x: x + plan.nutRadius * Math.sin((Math.PI * k) / 3), w: plan.screwZ + plan.nutRadius * Math.cos((Math.PI * k) / 3) }));
    const kind = side < 0 ? plan.screwTops.a : plan.screwTops.b;
    const topHole = (x: number) => (kind === "nut" ? hexagon(x) : ring(x, kind === "countersunk" ? plan.screwHeadRadius : plan.screwRadius));
    const face = (holes: Q[][], y: number, up: 1 | -1, outer: Q[] = outline) => {
      const all = [...outer, ...holes.flat()];
      const want: Vec3 = [0, up, 0];
      const between = (a: Q, b: Q) => {
        const dx = b.x - a.x, dw = b.w - a.w, length2 = dx * dx + dw * dw;
        return outer
          .map((p) => ({ p, t: ((p.x - a.x) * dx + (p.w - a.w) * dw) / length2 }))
          .filter(({ p, t }) => t > 1e-9 && t < 1 - 1e-9 && Math.abs((p.x - a.x) * dw - (p.w - a.w) * dx) / Math.sqrt(length2) < 1e-7)
          .sort((m, n) => m.t - n.t)
          .map(({ p }) => p);
      };
      THREE.ShapeUtils.triangulateShape(outer.map((q) => new THREE.Vector2(q.x, q.w)), holes.map((points) => points.map((q) => new THREE.Vector2(q.x, q.w)))).forEach(([i, j, k]) => {
        const corners = [all[i], all[j], all[k]];
        const loop = corners.flatMap((q, n) => [q, ...between(q, corners[(n + 1) % 3])]);
        if (loop.length === 3) return push(p3(corners[0], y), p3(corners[1], y), p3(corners[2], y), want);
        const middle: Q = { x: (corners[0].x + corners[1].x + corners[2].x) / 3, w: (corners[0].w + corners[1].w + corners[2].w) / 3 };
        loop.forEach((q, n) => push(p3(q, y), p3(loop[(n + 1) % loop.length], y), p3(middle, y), want));
      });
    };
    face(plan.screwXs.map(topHole), top, 1);
    face(plan.screwXs.map((x) => ring(x, plan.screwRadius)), bottom, -1);
    // A nut's pocket has a floor round the hole, facing up.
    if (kind === "nut") plan.screwXs.forEach((x) => face([ring(x, plan.screwRadius)], top - plan.nutDepth, 1, hexagon(x)));
    outline.forEach((p, n) => {
      const q = outline[(n + 1) % outline.length];
      // Along the axis under its own knuckle, the leaf goes on into the knuckle.
      if (p.w === start && q.w === start && joins.some(([x0, x1]) => Math.min(p.x, q.x) >= x0 - 1e-9 && Math.max(p.x, q.x) <= x1 + 1e-9)) return;
      // Counter-clockwise in (x, w): outwards is to the right of the way round.
      const want: Vec3 = [q.w - p.w, 0, side * (p.x - q.x)];
      push(p3(p, bottom), p3(q, bottom), p3(q, top), want);
      push(p3(p, bottom), p3(q, top), p3(p, top), want);
    });
    // Each hole: straight up from the bottom, then, countersunk, widening to its head at the top, or for a nut up to the
    // pocket's floor, the pocket's six walls above it.
    const levels = kind === "countersunk"
      ? [{ r: plan.screwRadius, y: bottom }, { r: plan.screwRadius, y: top - plan.screwSink }, { r: plan.screwHeadRadius, y: top }]
      : [{ r: plan.screwRadius, y: bottom }, { r: plan.screwRadius, y: kind === "nut" ? top - plan.nutDepth : top }];
    const tube = (x: number, lower: Q[], y0: number, upper: Q[], y1: number) => {
      lower.forEach((p, k) => {
        const l = (k + 1) % lower.length;
        // Into the hole, towards its axis.
        const want: Vec3 = [x - p.x, 0, side * (plan.screwZ - p.w)];
        push(p3(p, y0), p3(lower[l], y0), p3(upper[l], y1), want);
        push(p3(p, y0), p3(upper[l], y1), p3(upper[k], y1), want);
      });
    };
    plan.screwXs.forEach((x) => {
      for (let level = 0; level + 1 < levels.length; level += 1) tube(x, ring(x, levels[level].r), levels[level].y, ring(x, levels[level + 1].r), levels[level + 1].y);
      if (kind === "nut") tube(x, hexagon(x), top - plan.nutDepth, hexagon(x), top);
    });
  };

  // Part A: knuckles with the pin, joined by the pin and the leaf in between (with fingers, by the pin alone).
  // Without the pin (a pin of one's own goes in) A's knuckles carry the same bore as B's, end to end.
  // In the cone style there is no pin and no bore: A's knuckles end in a cone towards each neighbour, which nests into B's recess.
  const coned = plan.style === "cone";
  const a = plan.segments.filter((segment) => segment.owner === "a");
  a.forEach((segment, index) => {
    walls(s.aCap, segment.x0, segment.x1, false, true);
    if (plan.pinless && !coned) walls(s.boreA, segment.x0, segment.x1, true);
    const hole = coned ? s.coneBase : plan.pinless ? s.boreA : s.pin;
    const endHoles = plan.pinless && !coned ? [s.boreA] : [];
    if (index === 0) cap(s.aCap, endHoles, left, -1);
    else {
      cap(s.aCap, [hole], segment.x0, -1);
      if (coned) cone(segment.x0, plan.coneRadius, segment.x0 - plan.coneRadius, true);
    }
    if (index === a.length - 1 && plan.style === "liftOff") {
      // Lift-off: the pin goes on from A's only knuckle through B's sleeve to the end, where the sleeve comes off.
      cap(s.aCap, [s.pin], segment.x1, 1);
      walls(s.pin, segment.x1, rightEnd);
      cap(s.pin, [], rightEnd, 1);
    } else if (index === a.length - 1) cap(s.aCap, endHoles, rightEnd, 1);
    else {
      cap(s.aCap, [hole], segment.x1, 1);
      if (coned) cone(segment.x1, plan.coneRadius, segment.x1 + plan.coneRadius, true);
      const next = a[index + 1];
      if (!plan.pinless && !coned) walls(s.pin, segment.x1, next.x0);
    }
  });
  const leaves = hingeLeaves(plan);
  leaves.filter((leaf) => leaf.side < 0).forEach(plate);

  // Part B: its leaf runs the whole length (or a finger under each knuckle), its knuckles carry the bore.
  const firstOfB = triangles.length;
  const b = plan.segments.filter((segment) => segment.owner === "b");
  b.forEach((segment) => {
    if (plan.style === "snap") {
      // The clip: one loop round the knuckle, down the slot and round the bore, open only where the leaf joins it.
      walls(s.clip, segment.x0, segment.x1, false, true);
      cap(s.clip, [], segment.x0, -1);
      cap(s.clip, [], segment.x1, 1);
      return;
    }
    walls(s.bKnuckle, segment.x0, segment.x1, false, true);
    if (coned) {
      // A blind conical recess in each end face, for the cones of the neighbours.
      cap(s.bCap, [s.recess], segment.x0, -1);
      cone(segment.x0, plan.recessRadius, segment.x0 + plan.recessDepth, false);
      cap(s.bCap, [s.recess], segment.x1, 1);
      cone(segment.x1, plan.recessRadius, segment.x1 - plan.recessDepth, false);
    } else {
      cap(s.bCap, [s.boreB], segment.x0, -1);
      walls(s.boreB, segment.x0, segment.x1, true);
      cap(s.bCap, [s.boreB], segment.x1, 1);
    }
  });
  leaves.filter((leaf) => leaf.side > 0).forEach(plate);
  if (plan.angle !== 0) {
    // B folds up (or down) about the axis through the middle of the pin (y = radius, z = 0).
    const turn = (plan.angle * Math.PI) / 180;
    const sin = Math.sin(turn);
    const cos = Math.cos(turn);
    for (let i = firstOfB; i < triangles.length; i += 1) {
      triangles[i] = triangles[i].map(([px, py, pz]): Vec3 => {
        const dy = py - plan.radius;
        return [px, plan.radius + dy * cos + pz * sin, -dy * sin + pz * cos];
      });
    }
  }
  return triangles;
}

/** A closed, watertight hinge from y = 0 to y = height, centred on x and z. */
export function createHingeGeometry(shape: HingeShapeFields): THREE.BufferGeometry {
  const positions: number[] = [];
  hingeTriangles(shape).forEach((triangle) => triangle.forEach((vertex) => positions.push(...vertex)));
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(30));
  raw.dispose();
  geometry.computeBoundingBox();
  return geometry;
}

export type HingeLocalPart = Pick<WorkplaneShape, "kind" | "x" | "z" | "elevation" | "width" | "depth" | "height" | "rotationX" | "rotationZ" | "bevel" | "hole" | "screwHoleShaft" | "screwHoleAngle" | "sides" | "cylinderAngle"> & {
  /** Local yaw in degrees for an oriented part (quarter-cylinder leaf corner). */
  rotation?: number;
  /** Its knuckle's index in `plan.segments`, for a knuckle of B whose parts are joined and cut on their own (the cone and snap hinges). */
  knuckle?: number;
};

/**
 * The exact body in parts the CAD kernel already knows - boxes, lying
 * cylinders and lying tubes, upright cylinders for rounded leaf corners - in
 * the shape's own frame: x along the axis, `elevation` from the bottom of the
 * shape, before its own turn. Overlapping parts are fused into the two bodies;
 * the screw holes are parts marked `hole`, cut out of them afterwards. The cone
 * hinge's cones are lying cones on A's knuckles; each knuckle of B, with the
 * strip under it, has its two recesses cut on its own (`knuckle`), as the cone
 * of the neighbour sits in each recess and would be cut with it. The snap
 * hinge's clips are opened the same way, each on its own round the pin: a box
 * for the slot and two boxes turned 45 degrees for the lead-in.
 */
export function hingeLocalParts(shape: HingeShapeFields, options?: { raisedBoreInset?: number }): HingeLocalPart[] {
  const plan = hingePlan(shape);
  const { width, depth, radius, leaf, leafStart: e, leafStartB: eB, lift, knuckleLength, pinRadius, boreRadius, cornerRadius: r } = plan;
  const half = depth / 2;
  // A cylinder or tube lies along x when turned 90 degrees about z; its height is then its length.
  const lying = (x: number, diameter: number, length: number) => ({ x, z: 0, elevation: radius - length / 2, width: diameter, depth: diameter, height: length, rotationZ: 90 });
  // A leaf or finger (`side` -1 for A, 1 for B, from x0 to x1) from the leaf's start out: one box, or with rounded corners
  // two boxes and a cylinder in each corner. B's raised leaf stands on its lift.
  const leafParts = ({ side, x0, x1 }: ReturnType<typeof hingeLeaves>[number]): HingeLocalPart[] => {
    const x = (x0 + x1) / 2, long = x1 - x0;
    const start = side < 0 ? e : eB, bottom = side < 0 ? 0 : lift;
    // A full cylinder reaches `2 * r` inward from the outer edge; when that crosses `start` it would bridge into the knuckle
    // gap and weld the two leaves together, so use a 90-degree quarter-cylinder strictly in the outer corner quadrant.
    const quarter = 2 * r > half - start;
    return r <= 0
      ? [{ kind: "box", x, z: (side * (half + start)) / 2, elevation: bottom, width: long, depth: half - start, height: leaf }]
      : [
        { kind: "box", x, z: (side * (half - r + start)) / 2, elevation: bottom, width: long, depth: half - r - start, height: leaf },
        { kind: "box", x, z: side * (half - r / 2), elevation: bottom, width: long - 2 * r, depth: r, height: leaf },
        ...[-1, 1].map((end): HingeLocalPart => ({
          kind: "cylinder",
          x: x + end * (long / 2 - r),
          z: side * (half - r),
          elevation: bottom,
          width: 2 * r,
          depth: 2 * r,
          height: leaf,
          ...(quarter ? { cylinderAngle: 90, rotation: side < 0 ? (end > 0 ? 0 : 90) : (end > 0 ? -90 : 180) } : {}),
        })),
      ];
  };
  // The screw holes as cutters reaching a little past both faces: countersunk with the head on top, or straight.
  // A nut's pocket is a six-sided prism from its floor up past the top, its flats across the axis, the hole a cylinder.
  const screwParts = (side: 1 | -1): HingeLocalPart[] => plan.screwXs.flatMap((x): HingeLocalPart[] => {
    const kind = side < 0 ? plan.screwTops.a : plan.screwTops.b;
    const z = side * plan.screwZ;
    const bottom = side < 0 ? 0 : lift;
    if (kind === "countersunk") return [{ kind: "countersink", x, z, elevation: bottom - SCREW_OVERCUT, width: 2 * (plan.screwHeadRadius + SCREW_OVERCUT), depth: 2 * (plan.screwHeadRadius + SCREW_OVERCUT), height: leaf + 2 * SCREW_OVERCUT, screwHoleShaft: 2 * plan.screwRadius, screwHoleAngle: 90, hole: true }];
    const hole: HingeLocalPart = { kind: "cylinder", x, z, elevation: bottom - SCREW_OVERCUT, width: 2 * plan.screwRadius, depth: 2 * plan.screwRadius, height: leaf + 2 * SCREW_OVERCUT, hole: true };
    if (kind !== "nut") return [hole];
    return [hole, { kind: "polygon", sides: 6, x, z, elevation: bottom + leaf - plan.nutDepth, width: plan.nutWidth, depth: 2 * plan.nutRadius, height: plan.nutDepth + SCREW_OVERCUT, hole: true }];
  });
  const leaves = hingeLeaves(plan);
  const aLeaf = leaves.filter((one) => one.side < 0).flatMap(leafParts);
  const bLeaf = leaves.filter((one) => one.side > 0).flatMap(leafParts);
  const parts: HingeLocalPart[] = [...aLeaf, ...bLeaf];
  // B's parts that fold up with it; its tubes lie on the axis and only spin in place.
  const folding = new Set<HingeLocalPart>(bLeaf);
  // The pin runs the whole length: through all knuckles, or (lift-off) on into the upper one, which lifts off it.
  if (plan.style === "pin" || plan.style === "liftOff" || plan.style === "snap") parts.push({ kind: "cylinder", ...lying(0, pinRadius * 2, width) });
  const coned = plan.style === "cone";
  // A cone lying on the axis, its base of radius `base` at `x` and its point at `apexX`: turned -90 degrees about z its
  // point is towards +x, turned 90 towards -x.
  const cone = (x: number, base: number, apexX: number): HingeLocalPart => ({ kind: "cone", ...lying((x + apexX) / 2, 2 * base, Math.abs(apexX - x)), rotationZ: apexX > x ? -90 : 90 });
  // A teardrop bore's point (#2405): a square standing on its corner, its sides as long as the bore's radius, its top
  // corner the point; a little longer than the knuckle. It stays upright when B folds, as the tube it is cut from only
  // spins in place, and it is cut from its own knuckle alone, as the pin lies in it and would be cut with it.
  const point = (center: number, bore: number, tip: number, index: number): HingeLocalPart => ({ kind: "box", x: center, z: 0, elevation: radius + tip - bore / Math.SQRT2 - bore / 2, width: knuckleLength + 2 * SNAP_OVERCUT, depth: bore, height: bore, rotationX: 45, hole: true, knuckle: index });
  plan.segments.forEach((segment, index) => {
    const center = (segment.x0 + segment.x1) / 2;
    if (segment.owner === "a") {
      // A pinless hinge has a bore through A's knuckles too, as B's or tight round the pin (#2405).
      if (plan.pinless) {
        const pointed = plan.tipA > plan.boreRadiusA + 1e-6;
        parts.push({ kind: "tube", ...lying(center, radius * 2, knuckleLength), bevel: radius - plan.boreRadiusA, ...(pointed ? { knuckle: index } : {}) });
        if (pointed) parts.push(point(center, plan.boreRadiusA, plan.tipA, index));
      } else parts.push({ kind: "cylinder", ...lying(center, radius * 2, knuckleLength) });
      parts.push({ kind: "box", x: center, z: -e / 2, elevation: 0, width: knuckleLength, depth: e, height: leaf });
      // The cone hinge's cones point into the neighbours, their bases a little inside this knuckle.
      if (coned && index > 0) parts.push(cone(segment.x0 + CONE_OVERCUT, plan.coneRadius + CONE_OVERCUT, segment.x0 - plan.coneRadius));
      if (coned && index < plan.segments.length - 1) parts.push(cone(segment.x1 - CONE_OVERCUT, plan.coneRadius + CONE_OVERCUT, segment.x1 + plan.coneRadius));
    } else if (coned) {
      // The knuckle and the strip under it, with a recess for the neighbour's cone at each end.
      parts.push(
        { kind: "cylinder", ...lying(center, radius * 2, knuckleLength), knuckle: index },
        { ...cone(segment.x0 - CONE_OVERCUT, plan.recessRadius + CONE_OVERCUT, segment.x0 + plan.recessDepth), hole: true, knuckle: index },
        { ...cone(segment.x1 + CONE_OVERCUT, plan.recessRadius + CONE_OVERCUT, segment.x1 - plan.recessDepth), hole: true, knuckle: index },
      );
      const under: HingeLocalPart = { kind: "box", x: center, z: eB / 2, elevation: lift, width: knuckleLength, depth: eB, height: leaf, knuckle: index };
      parts.push(under);
      folding.add(under);
    } else {
      // The snap hinge's clip is cut open on its own, as the pin lies in it and would be cut with it; so is a teardrop bore.
      const pointed = plan.tipB > boreRadius + 1e-6;
      const own = plan.style === "snap" || pointed ? { knuckle: index } : {};
      parts.push({ kind: "tube", ...lying(center, radius * 2, knuckleLength), bevel: radius - boreRadius, ...own });
      if (pointed) parts.push(point(center, boreRadius, plan.tipB, index));
      // Raised, the strip under the knuckle starts in the tube's wall where the bore ends at the leaf's height nearest the
      // axis, so the pin stays free and the leaf still reaches the knuckle. When folded, exact tangency to the bore can
      // make OCCT fuse invalid; callers may pass a small `raisedBoreInset` fallback to step slightly into the tube wall.
      const near = Math.max(0, lift - radius, radius - lift - leaf);
      const tangentFrom = lift > 0 ? Math.sqrt(Math.max(0, boreRadius * boreRadius - near * near)) : 0;
      const inset = lift > 0 && options?.raisedBoreInset ? Math.min(options.raisedBoreInset, (radius - boreRadius) * 0.25, Math.max(0, eB - tangentFrom - 0.05)) : 0;
      const from = tangentFrom + inset;
      const under: HingeLocalPart = { kind: "box", x: center, z: (from + eB) / 2, elevation: lift, width: knuckleLength, depth: eB - from, height: leaf, ...own };
      parts.push(under);
      folding.add(under);
      if (plan.style === "snap") {
        // The opening: a slot from inside the bore up through the top, and for the lead-in a square turned 45 degrees on
        // each of its edges, its corner where the chamfer meets the slot. All a little longer than the knuckle and turning with B.
        const long = knuckleLength + 2 * SNAP_OVERCUT;
        const cutters: HingeLocalPart[] = [{ kind: "box", x: center, z: 0, elevation: radius, width: long, depth: 2 * plan.snapHalf, height: radius + SNAP_OVERCUT, hole: true, knuckle: index }];
        const side = plan.snapLeadIn * Math.SQRT2;
        if (side > 0) cutters.push(...[-1, 1].map((end): HingeLocalPart => ({ kind: "box", x: center, z: end * plan.snapHalf, elevation: 2 * radius - side / 2, width: long, depth: side, height: side, rotationX: 45, hole: true, knuckle: index })));
        parts.push(...cutters);
        cutters.forEach((part) => folding.add(part));
      }
    }
  });
  const bScrews = screwParts(1);
  parts.push(...screwParts(-1), ...bScrews);
  bScrews.forEach((part) => folding.add(part));
  if (plan.angle !== 0) {
    // B's leaf, holes and all, folds up (or down) about the axis and turns with it.
    const turn = (plan.angle * Math.PI) / 180;
    folding.forEach((part) => {
      const dy = (part.elevation ?? 0) + part.height / 2 - radius;
      const dz = part.z ?? 0;
      part.elevation = radius + dy * Math.cos(turn) + dz * Math.sin(turn) - part.height / 2;
      part.z = -dy * Math.sin(turn) + dz * Math.cos(turn);
      // On top of its own turn: the snap clip's lead-in stands at 45 degrees.
      part.rotationX = (part.rotationX ?? 0) - plan.angle;
    });
  }
  return parts;
}

/**
 * A hinge scaled the same in all three directions (Keep proportions, a percentage, a handle with Shift, a group opened
 * again, the AI tool; Discussion #2845) keeps its pin, leaf, cones, corners and knuckles in the same proportion to its
 * knuckle: left in millimetres the pin stayed 3 mm in a hinge twice the size and rattled in its bores. A change of one
 * size, or of two, is the user's own and leaves them alone. Sizes snapped to a grid are not quite alike, so the three
 * may differ by `UNIFORM_SCALE_TOLERANCE`, as long as each of them really moved. The play is a printer's, not a size, and stays.
 */
const UNIFORM_SCALE_TOLERANCE = 0.05;

export function hingeScaledPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (shape.kind !== "hinge") return patch;
  const ratio = (next: number | undefined, current: number | undefined) => (Number.isFinite(next) && (next as number) > 0 && (current ?? 0) > 0 ? (next as number) / (current as number) : NaN);
  const factor = ratio(patch.height, shape.height);
  const widthFactor = ratio(patch.width, shape.width);
  const depthFactor = ratio(patch.depth, shape.depth ?? shape.size ?? shape.width);
  if (!Number.isFinite(factor) || Math.abs(factor - 1) < 1e-6) return patch;
  if (!Number.isFinite(widthFactor) || !Number.isFinite(depthFactor)) return patch;
  // Every size has to have moved, the same way and by a like amount: a height alone changed by a few per cent (or one
  // step of a drag along one axis) is not a scale all round, however close the other two stay to it.
  const steps = [widthFactor, depthFactor, factor].map((value) => Math.log(value));
  const magnitudes = steps.map((step) => Math.abs(step));
  if (steps.some((step) => Math.sign(step) !== Math.sign(steps[2]!)) || Math.min(...magnitudes) < 0.5 * Math.max(...magnitudes)) return patch;
  if (Math.abs(widthFactor / factor - 1) > UNIFORM_SCALE_TOLERANCE || Math.abs(depthFactor / factor - 1) > UNIFORM_SCALE_TOLERANCE || Math.abs(widthFactor / depthFactor - 1) > UNIFORM_SCALE_TOLERANCE) return patch;
  const clearance = normalizeHingeClearance(shape.hingeClearance);
  const style = normalizeHingeStyle(shape.hingeStyle, shape.hingePinless);
  const height = patch.height as number;
  const next: Partial<WorkplaneShape> = {};
  const pin = normalizeHingePinDiameter(normalizeHingePinDiameter(shape.hingePinDiameter, shape.height, clearance) * factor, height, clearance);
  next.hingePinDiameter = pin;
  // A cone has one knuckle's length to grow in, not the whole hinge's.
  const knuckle = normalizeHingeKnuckleWidth(shape.hingeKnuckleWidth);
  const scaledKnuckle = knuckle !== undefined ? normalizeHingeKnuckleWidth(knuckle * factor) : undefined;
  const knuckleLength = hingePlan({ ...shape, ...patch, hingePinDiameter: pin, ...(scaledKnuckle !== undefined && !("hingeKnuckleWidth" in patch) ? { hingeKnuckleWidth: scaledKnuckle } : {}) }).knuckleLength;
  // The leaf is always written: left to its default it kept the old thickness while the pin grew.
  const leaf = normalizeHingeLeafThickness(shape.hingeLeafThickness, shape.height, normalizeHingePinDiameter(shape.hingePinDiameter, shape.height, clearance), clearance, style) * factor;
  const maxLeaf = hingeMaxLeafThickness(height, pin, clearance, style, shape.hingeLeafStyle === "raised");
  next.hingeLeafThickness = clamp(leaf, Math.min(MIN_HINGE_LEAF_THICKNESS, maxLeaf), maxLeaf);
  const cone = shape.hingeConeSize;
  if (cone !== undefined && cone > 0) next.hingeConeSize = Math.max(0.6, Math.min(cone * factor, Math.max(0.6, hingeLargestConeSize(knuckleLength, height, clearance))));
  const corner = shape.hingeCornerRadius;
  if (corner !== undefined && corner > 0) next.hingeCornerRadius = corner * factor;
  if (scaledKnuckle !== undefined) next.hingeKnuckleWidth = scaledKnuckle;
  for (const key of Object.keys(next) as Array<keyof typeof next>) if (key in patch) delete next[key];
  return { ...patch, ...next };
}

const COLLISION_EPS = 1e-4;

function pointToSegmentDistanceSq(p: P, a: P, b: P): number {
  const du = b.u - a.u;
  const dv = b.v - a.v;
  const len2 = du * du + dv * dv;
  if (len2 <= 1e-18) return (p.u - a.u) ** 2 + (p.v - a.v) ** 2;
  const t = clamp(((p.u - a.u) * du + (p.v - a.v) * dv) / len2, 0, 1);
  const cu = a.u + t * du;
  const cv = a.v + t * dv;
  return (p.u - cu) ** 2 + (p.v - cv) ** 2;
}

function pointStrictlyInsidePolygon(p: P, poly: readonly P[], eps: number): boolean {
  let inside = false;
  const eps2 = eps * eps;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (pointToSegmentDistanceSq(p, a, b) <= eps2) return false;
    if ((a.v > p.v) !== (b.v > p.v) && p.u < ((b.u - a.u) * (p.v - a.v)) / (b.v - a.v) + a.u) inside = !inside;
  }
  return inside;
}

function polygonsStrictlyOverlap(a: readonly P[], b: readonly P[], eps = COLLISION_EPS): boolean {
  let aMinU = Infinity, aMaxU = -Infinity, aMinV = Infinity, aMaxV = -Infinity;
  for (const p of a) {
    if (p.u < aMinU) aMinU = p.u;
    if (p.u > aMaxU) aMaxU = p.u;
    if (p.v < aMinV) aMinV = p.v;
    if (p.v > aMaxV) aMaxV = p.v;
  }
  let bMinU = Infinity, bMaxU = -Infinity, bMinV = Infinity, bMaxV = -Infinity;
  for (const p of b) {
    if (p.u < bMinU) bMinU = p.u;
    if (p.u > bMaxU) bMaxU = p.u;
    if (p.v < bMinV) bMinV = p.v;
    if (p.v > bMaxV) bMaxV = p.v;
  }
  if (aMaxU <= bMinU + eps || bMaxU <= aMinU + eps || aMaxV <= bMinV + eps || bMaxV <= aMinV + eps) return false;

  for (let i = 0; i < a.length; i += 1) {
    const p = a[i];
    const q = a[(i + 1) % a.length];
    if (pointStrictlyInsidePolygon(p, b, eps)) return true;
    if (pointStrictlyInsidePolygon({ u: (p.u + q.u) / 2, v: (p.v + q.v) / 2 }, b, eps)) return true;
  }
  for (let i = 0; i < b.length; i += 1) {
    const p = b[i];
    const q = b[(i + 1) % b.length];
    if (pointStrictlyInsidePolygon(p, a, eps)) return true;
    if (pointStrictlyInsidePolygon({ u: (p.u + q.u) / 2, v: (p.v + q.v) / 2 }, a, eps)) return true;
  }
  for (let i = 0; i < a.length; i += 1) {
    const p = a[i];
    const q = a[(i + 1) % a.length];
    const lenPQ = Math.hypot(q.u - p.u, q.v - p.v);
    if (lenPQ <= eps) continue;
    for (let j = 0; j < b.length; j += 1) {
      const r = b[j];
      const s = b[(j + 1) % b.length];
      const lenRS = Math.hypot(s.u - r.u, s.v - r.v);
      if (lenRS <= eps) continue;
      const hit = crossing(p, q, r, s);
      if (hit && hit.t * lenPQ > eps && (1 - hit.t) * lenPQ > eps && hit.k * lenRS > eps && (1 - hit.k) * lenRS > eps) return true;
    }
  }
  return false;
}

function rotateSection(points: readonly P[], radius: number, angleDeg: number): P[] {
  const turn = (angleDeg * Math.PI) / 180;
  const sin = Math.sin(turn);
  const cos = Math.cos(turn);
  return points.map((p) => {
    const dv = p.v - radius;
    return { u: -dv * sin + p.u * cos, v: radius + dv * cos + p.u * sin };
  });
}

/** Maximum distance from the axis a leaf reaches at coordinate `xAbs` (>= 0), taking rounded outer corners into account. */
function leafMaxReachAt(plan: HingePlan, xAbs: number): number {
  const half = plan.depth / 2;
  const r = plan.cornerRadius;
  const straight = plan.width / 2 - r;
  if (r <= 0 || xAbs <= straight) return half;
  const dx = Math.min(r, xAbs - straight);
  return half - r + Math.sqrt(Math.max(0, r * r - dx * dx));
}

/** Smallest |x| covered by segments of `owner`. */
function nearestAxisX(plan: HingePlan, owner: "a" | "b"): number {
  let best = Infinity;
  for (const segment of plan.segments) {
    if (segment.owner !== owner) continue;
    const near = segment.x0 <= 0 && segment.x1 >= 0 ? 0 : Math.min(Math.abs(segment.x0), Math.abs(segment.x1));
    if (near < best) best = near;
  }
  return best;
}

/**
 * Whether part A and part B of a hinge run into each other at `plan.angle` (derived from the exact
 * cross-sections in `hingeSections`, without changing the body). Fingers sit in alternating x-bands
 * separated by `clearance` and never collide.
 */
export function hingeLeavesCollide(plan: HingePlan, angleDeg = plan.angle): boolean {
  if (plan.fingers || angleDeg === 0) return false;
  const sections = hingeSections(plan);
  // 1. Leaf A vs Leaf B: both span the full width, so at x = 0 both reach full depth/2.
  const bLeafRot = rotateSection(sections.bLeaf, plan.radius, angleDeg);
  if (polygonsStrictlyOverlap(sections.aLeaf, bLeafRot)) return true;

  // 2. A's knuckles (including their leaf-root bridge) vs Leaf B over A's knuckles' x-range.
  const reachBAtA = leafMaxReachAt(plan, nearestAxisX(plan, "a"));
  if (reachBAtA > plan.leafStartB + COLLISION_EPS) {
    const bLeafAtA: P[] = [
      { u: plan.leafStartB, v: plan.lift },
      { u: reachBAtA, v: plan.lift },
      { u: reachBAtA, v: plan.lift + plan.leaf },
      { u: plan.leafStartB, v: plan.lift + plan.leaf },
    ];
    if (polygonsStrictlyOverlap(sections.aCap, rotateSection(bLeafAtA, plan.radius, angleDeg))) return true;
  }

  // 3. Leaf A over B's knuckles' x-range vs B's knuckles (or open snap clip).
  const reachAAtB = leafMaxReachAt(plan, nearestAxisX(plan, "b"));
  if (reachAAtB > plan.leafStart + COLLISION_EPS) {
    const aLeafAtB: P[] = [
      { u: -reachAAtB, v: 0 },
      { u: -plan.leafStart, v: 0 },
      { u: -plan.leafStart, v: plan.leaf },
      { u: -reachAAtB, v: plan.leaf },
    ];
    const bKnuckle = plan.style === "snap" ? sections.clip : sections.bCap;
    if (polygonsStrictlyOverlap(aLeafAtB, rotateSection(bKnuckle, plan.radius, angleDeg))) return true;
  }

  return false;
}
