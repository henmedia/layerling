import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { shaftBoreRing, type ShaftBore } from "@/lib/shaftBore";
import type { MeasurementAccuracy, ThreadDrive, ThreadHand, ThreadHead, ThreadProfile, ThreadRole, WorkplaneWorkspaceSettings } from "@/types/layerling";
import { numberLocale, t, translate, type Language } from "@/lib/i18n";
import { formatFractionalInches, formatLengthWithUnit, lengthDisplayUnit, showsInchFractions } from "@/lib/measurementUnits";
import { isThreadProfile } from "@/lib/threadProfiles";
import { KNOB_LOBES, KNOB_SCALLOP_CENTER, KNOB_SCALLOP_RADIUS, MAX_KNOB_LOBES, MIN_KNOB_LOBES, MIN_KNOB_SCALLOP_RADIUS, maxKnobScallopShare, knobOutline, outlineAngles, outlineDepth, outlineRadius, tiersFootprint, type ThreadOutline, type ThreadOutlineTier } from "@/lib/threadOutline";
import type { MessageKey } from "@/lib/messages.en";
import { MAX_THREAD_DIAMETER, MAX_THREAD_QUALITY, MIN_THREAD_DIAMETER, MIN_THREAD_QUALITY, THREAD_DIAMETER_SLIDER_MAX } from "@/lib/threadDiameterLimits";

export const DEFAULT_THREAD_ROLE: ThreadRole = "rod";
export const DEFAULT_THREAD_HEAD: ThreadHead = "cylinder";
export const THREAD_DRIVES: readonly ThreadDrive[] = ["hex", "torx", "phillips", "slot", "robertson", "none"];
export const DEFAULT_THREAD_HAND: ThreadHand = "right";
export const DEFAULT_THREAD_PROFILE: ThreadProfile = "v";
export const DEFAULT_THREAD_DIAMETER = 6;
export const DEFAULT_THREAD_PITCH = 1;
/**
 * Spiel einer neuen Mutter oder eines neuen Gewindelochs (Durchmesser). Der Spalt zwischen
 * den Flanken ist nur etwa halb so gross wie das Spiel im Radius: 0,2 mm liessen bei einem
 * Spitzgewinde 0,05 mm und ein gedrucktes Paar drehte sich nicht (Video von HL ModTech, 12.10.2026).
 */
export const DEFAULT_THREAD_CLEARANCE = 0.4;
/** Was ein Gewinde ohne gespeichertes Spiel behaelt: so hat es immer geladen, es soll nicht lockerer werden. */
export const LEGACY_THREAD_CLEARANCE = 0.2;
export const DEFAULT_THREAD_QUALITY = 48;

export { MAX_THREAD_DIAMETER, MAX_THREAD_QUALITY, MIN_THREAD_DIAMETER, MIN_THREAD_QUALITY, THREAD_DIAMETER_SLIDER_MAX } from "@/lib/threadDiameterLimits";
export const MIN_THREAD_PITCH = 0.2;
export const MAX_THREAD_PITCH = 12;
export const MIN_THREAD_CLEARANCE = 0;
export const MAX_THREAD_CLEARANCE = 1.5;
/**
 * Spiel fuer Aussengewinde (Stange, Schraube): so viel duenner wird der
 * Bolzen im Durchmesser. Ein eigenes Feld mit 0 als Vorgabe, weil
 * `threadClearance` auch bei Stange und Schraube schon 0,2 mm gespeichert
 * hat, ohne dass es dort je gewirkt haette - wuerde es jetzt wirken, kaeme
 * jeder alte Bolzen duenner heraus.
 */
export const DEFAULT_THREAD_BOLT_CLEARANCE = 0;
export const MIN_THREAD_BOLT_CLEARANCE = 0;
export const MAX_THREAD_BOLT_CLEARANCE = 1;
/**
 * Spiel entlang der Achse fuer Innengewinde (Mutter, Gewindeloch), in mm (#256): so viel duenner
 * wird jeder Zahn der Mutter, der Durchmesser bleibt. Das Spiel im Durchmesser (`threadClearance`)
 * oeffnet die Flanken nur zu etwa 0,58 seines Betrags - wer eine senkrechte Luecke will, muesste
 * den Durchmesser weit aufmachen und bekaeme seitliches Schlackern. 0 als Vorgabe, damit kein
 * gespeichertes Gewinde anders herauskommt. Hoechstens ein Fuenftel der Steigung: darueber
 * bleibt vom Zahn der Mutter nichts mehr.
 */
export const DEFAULT_THREAD_AXIAL_CLEARANCE = 0;
export const MAX_THREAD_AXIAL_CLEARANCE = 1;
const MAX_AXIAL_CLEARANCE_PER_PITCH = 0.2;

/**
 * Das eigene Profil: ein symmetrisches Trapez mit ebener Kuppe und ebenem Grund gleicher Breite,
 * bestimmt durch die Gewindetiefe (Aussen- minus Kernradius, in mm) und den Flankenwinkel, den
 * Oeffnungswinkel der beiden Flanken (60 Grad beim Spitzgewinde, 30 beim Trapezgewinde). Wer
 * ohne Stuetzen drucken will, geht auf 90 Grad oder weniger: dann ist keine Flanke flacher als
 * 45 Grad zur Waagerechten. Vorgabe ist die Tiefe des Spitzgewindes bei 60 Grad.
 */
export const DEFAULT_THREAD_FLANK_ANGLE = 60;
export const MIN_THREAD_FLANK_ANGLE = 10;
export const MAX_THREAD_FLANK_ANGLE = 90;
const V_DEPTH_PER_PITCH = (5 / 8) * (Math.sqrt(3) / 2);
/** Both flanks together may take at most this much of a pitch; the rest is crest and root. */
const MAX_FLANK_SHARE_PER_PITCH = 0.9;
const MIN_DEPTH_PER_PITCH = 0.1;
const MAX_DEPTH_PER_DIAMETER = 0.4;
/** A tapered pipe thread (NPT, also BSPT and R) narrows 1 in 16 on the diameter. */
export const THREAD_TAPER_PER_DIAMETER = 1 / 16;
const LARGE_THREAD_QUALITY = 96;

/**
 * Ein Gewinde kann viele Gaenge haben, und jeder Gang kostet so viele Reihen
 * Punkte, wie sein Profil Punkte hat - vier beim Spitzgewinde, mehr bei den
 * gerundeten. Ohne Deckel liefe ein M2 ueber 100 mm in die Hunderttausende, also
 * wird die Zahl der Spalten gesenkt, bevor die Punktzahl entgleist.
 */
const MAX_THREAD_VERTICES = 140000;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function finite(value: number | undefined, fallback: number) {
  return Number.isFinite(value) ? (value as number) : fallback;
}

/** Wie weit Durchmesser und Steigung von der Norm abweichen duerfen und trotzdem als Normgroesse gelten. */
const SIZE_MATCH_TOLERANCE = 0.001;

/** "pipe" ist das Whitworth-Rohrgewinde G: Durchmesser in Millimetern, Steigung in Gaengen je Zoll. "bottle" sind Flaschenhaelse. */
export type ThreadSystem = "metric" | "inch" | "pipe" | "bottle";

export type ThreadSizeSpec = {
  /** Bleibt unuebersetzt: "M6" heisst in jeder Sprache M6. */
  id: string;
  system: ThreadSystem;
  diameter: number;
  pitch: number;
  /** Das Profil, das die Norm dieser Reihe vorschreibt. */
  profile: ThreadProfile;
  /** Ein eigenes Profil ("custom"): Gewindetiefe in mm und Flankenwinkel in Grad, wie die Norm sie vorgibt. */
  depth?: number;
  flankAngle?: number;
  /** Tapered 1 in 16, as NPT: the diameter is the wide end's. */
  taper?: boolean;
  /** Schluesselweite des Innensechskants. */
  socket: number;
  /** Zylinderkopf nach ISO 4762. */
  headDiameter: number;
  headHeight: number;
  /** Schluesselweite von Sechskantkopf und Mutter. */
  acrossFlats: number;
  nutHeight: number;
  /** Diameter of the 90 degree countersunk head: DIN 7991 (hex socket, the drive it comes with) from M3 to M20, ISO 7046 for M2, M2.5 and M3.5. DIN 7991 gives M22 and M24 a 60 degree head, so they stay twice the thread wide. */
  countersunkDiameter: number;
};

/**
 * Die metrischen Regelgewinde, mit denen man beim Drucken tatsaechlich zu tun
 * hat. Die Kopfmasse stammen aus ISO 4762, 4032 und DIN 7991, damit eine M6 hier
 * auch zu einer gekauften M6 passt; fuer freie Durchmesser rechnet
 * `derivedSizeSpec` dieselben Verhaeltnisse nach.
 */
const METRIC_SIZES: readonly ThreadSizeSpec[] = ([
  { id: "M2", system: "metric", diameter: 2, pitch: 0.4, socket: 1.5, headDiameter: 3.8, headHeight: 2, acrossFlats: 4, nutHeight: 1.6, countersunkDiameter: 3.8 },
  { id: "M2.5", system: "metric", diameter: 2.5, pitch: 0.45, socket: 2, headDiameter: 4.5, headHeight: 2.5, acrossFlats: 5, nutHeight: 2, countersunkDiameter: 4.7 },
  { id: "M3", system: "metric", diameter: 3, pitch: 0.5, socket: 2.5, headDiameter: 5.5, headHeight: 3, acrossFlats: 5.5, nutHeight: 2.4, countersunkDiameter: 6 },
  // M3.5 (Discussion #1908), a size of the second choice in ISO 261: hex and nut to ISO 4032 and the countersunk head to
  // ISO 7046 as the others, but ISO 4762 has no M3.5, so the socket head keeps the measures a thread of 3.5 mm had before.
  { id: "M3.5", system: "metric", diameter: 3.5, pitch: 0.6, ...proportionalHeadSizes(3.5), acrossFlats: 6, nutHeight: 2.8, countersunkDiameter: 7.3 },
  { id: "M4", system: "metric", diameter: 4, pitch: 0.7, socket: 3, headDiameter: 7, headHeight: 4, acrossFlats: 7, nutHeight: 3.2, countersunkDiameter: 8 },
  { id: "M5", system: "metric", diameter: 5, pitch: 0.8, socket: 4, headDiameter: 8.5, headHeight: 5, acrossFlats: 8, nutHeight: 4.7, countersunkDiameter: 10 },
  { id: "M6", system: "metric", diameter: 6, pitch: 1, socket: 5, headDiameter: 10, headHeight: 6, acrossFlats: 10, nutHeight: 5.2, countersunkDiameter: 12 },
  { id: "M8", system: "metric", diameter: 8, pitch: 1.25, socket: 6, headDiameter: 13, headHeight: 8, acrossFlats: 13, nutHeight: 6.8, countersunkDiameter: 16 },
  { id: "M10", system: "metric", diameter: 10, pitch: 1.5, socket: 8, headDiameter: 16, headHeight: 10, acrossFlats: 16, nutHeight: 8.4, countersunkDiameter: 20 },
  { id: "M12", system: "metric", diameter: 12, pitch: 1.75, socket: 10, headDiameter: 18, headHeight: 12, acrossFlats: 18, nutHeight: 10.8, countersunkDiameter: 24 },
  // Up to M24, about as far as the inch sizes reach (#659). Heads ISO 4762, nuts ISO 4032.
  { id: "M14", system: "metric", diameter: 14, pitch: 2, socket: 12, headDiameter: 21, headHeight: 14, acrossFlats: 21, nutHeight: 12.8, countersunkDiameter: 27 },
  { id: "M16", system: "metric", diameter: 16, pitch: 2, socket: 14, headDiameter: 24, headHeight: 16, acrossFlats: 24, nutHeight: 14.8, countersunkDiameter: 30 },
  { id: "M18", system: "metric", diameter: 18, pitch: 2.5, socket: 14, headDiameter: 27, headHeight: 18, acrossFlats: 27, nutHeight: 15.8, countersunkDiameter: 33 },
  { id: "M20", system: "metric", diameter: 20, pitch: 2.5, socket: 17, headDiameter: 30, headHeight: 20, acrossFlats: 30, nutHeight: 18, countersunkDiameter: 36 },
  { id: "M22", system: "metric", diameter: 22, pitch: 2.5, socket: 17, headDiameter: 33, headHeight: 22, acrossFlats: 34, nutHeight: 19.4, countersunkDiameter: 44 },
  { id: "M24", system: "metric", diameter: 24, pitch: 3, socket: 19, headDiameter: 36, headHeight: 24, acrossFlats: 36, nutHeight: 21.5, countersunkDiameter: 48 },
] satisfies Omit<ThreadSizeSpec, "profile">[]).map((size) => ({ ...size, profile: "v" as const }));

const MILLIMETRES_PER_INCH = 25.4;

/**
 * Zollgewinde in Grob (UNC) und Fein (UNF). Beide haben denselben
 * Flankenwinkel und dieselben Abflachungen wie das metrische ISO-Gewinde, also
 * baut sie derselbe Geometriezweig - es aendern sich nur Durchmesser und
 * Steigung. Die Masse stehen hier in Zoll, wie in den Normen ASME B18.3 und
 * B18.2.2, und werden beim Aufbau der Liste umgerechnet.
 *
 * Eine Abweichung ist bewusst: der Senkkopf bleibt auch hier ein 90-Grad-Kegel
 * wie beim metrischen Gewinde, waehrend die Zollnorm 82 Grad vorsieht. Der
 * Kopfdurchmesser stimmt, die Hoehe faellt dadurch etwas flacher aus und laesst
 * sich von Hand nachstellen.
 */
type InchSizeRow = {
  label: string;
  diameter: number;
  coarse: number;
  fine: number;
  headDiameter: number;
  headHeight: number;
  socket: number;
  acrossFlats: number;
  nutHeight: number;
  countersunkDiameter: number;
};

const INCH_ROWS: readonly InchSizeRow[] = [
  { label: "#4", diameter: 0.112, coarse: 40, fine: 48, headDiameter: 0.183, headHeight: 0.112, socket: 0.0938, acrossFlats: 0.25, nutHeight: 0.094, countersunkDiameter: 0.225 },
  { label: "#6", diameter: 0.138, coarse: 32, fine: 40, headDiameter: 0.226, headHeight: 0.138, socket: 0.1094, acrossFlats: 0.3125, nutHeight: 0.109, countersunkDiameter: 0.279 },
  { label: "#8", diameter: 0.164, coarse: 32, fine: 36, headDiameter: 0.27, headHeight: 0.164, socket: 0.1406, acrossFlats: 0.34375, nutHeight: 0.125, countersunkDiameter: 0.332 },
  { label: "#10", diameter: 0.19, coarse: 24, fine: 32, headDiameter: 0.312, headHeight: 0.19, socket: 0.1563, acrossFlats: 0.375, nutHeight: 0.125, countersunkDiameter: 0.385 },
  { label: "1/4\"", diameter: 0.25, coarse: 20, fine: 28, headDiameter: 0.375, headHeight: 0.25, socket: 0.1875, acrossFlats: 0.4375, nutHeight: 0.219, countersunkDiameter: 0.507 },
  { label: "5/16\"", diameter: 0.3125, coarse: 18, fine: 24, headDiameter: 0.469, headHeight: 0.3125, socket: 0.25, acrossFlats: 0.5, nutHeight: 0.266, countersunkDiameter: 0.635 },
  { label: "3/8\"", diameter: 0.375, coarse: 16, fine: 24, headDiameter: 0.562, headHeight: 0.375, socket: 0.3125, acrossFlats: 0.5625, nutHeight: 0.328, countersunkDiameter: 0.762 },
  { label: "7/16\"", diameter: 0.4375, coarse: 14, fine: 20, headDiameter: 0.656, headHeight: 0.4375, socket: 0.375, acrossFlats: 0.6875, nutHeight: 0.375, countersunkDiameter: 0.812 },
  { label: "1/2\"", diameter: 0.5, coarse: 13, fine: 20, headDiameter: 0.75, headHeight: 0.5, socket: 0.375, acrossFlats: 0.75, nutHeight: 0.4375, countersunkDiameter: 0.875 },
  { label: "5/8\"", diameter: 0.625, coarse: 11, fine: 18, headDiameter: 0.938, headHeight: 0.625, socket: 0.5, acrossFlats: 0.9375, nutHeight: 0.547, countersunkDiameter: 1 },
  { label: "3/4\"", diameter: 0.75, coarse: 10, fine: 16, headDiameter: 1.125, headHeight: 0.75, socket: 0.625, acrossFlats: 1.125, nutHeight: 0.641, countersunkDiameter: 1.25 },
  { label: "1\"", diameter: 1, coarse: 8, fine: 12, headDiameter: 1.5, headHeight: 1, socket: 0.75, acrossFlats: 1.5, nutHeight: 0.859, countersunkDiameter: 1.5 },
];

function inchSpec(row: InchSizeRow, threadsPerInch: number, series: "UNC" | "UNF" | "UNEF"): ThreadSizeSpec {
  const inches = (value: number) => value * MILLIMETRES_PER_INCH;
  return {
    id: `${row.label}-${threadsPerInch} ${series}`,
    system: "inch",
    diameter: inches(row.diameter),
    pitch: MILLIMETRES_PER_INCH / threadsPerInch,
    socket: inches(row.socket),
    headDiameter: inches(row.headDiameter),
    headHeight: inches(row.headHeight),
    acrossFlats: inches(row.acrossFlats),
    nutHeight: inches(row.nutHeight),
    countersunkDiameter: inches(row.countersunkDiameter),
    profile: "v",
  };
}

const INCH_COARSE_SIZES: readonly ThreadSizeSpec[] = INCH_ROWS.map((row) => inchSpec(row, row.coarse, "UNC"));
const INCH_FINE_SIZES: readonly ThreadSizeSpec[] = INCH_ROWS.map((row) => inchSpec(row, row.fine, "UNF"));

/** ASME B1.1-2003 Table 8: the graded extra-fine series, not the constant-pitch UN series.
 *  B1.1 specifies the thread, not the fastener head; reuse the known inch head sizes
 *  and the existing proportional defaults where there is no matching inch row.
 */
const INCH_EXTRA_FINE_ROWS: ReadonlyArray<{ label: string; diameter: number; threadsPerInch: number }> = [
  { label: "#12", diameter: 0.216, threadsPerInch: 32 },
  { label: "1/4\"", diameter: 0.25, threadsPerInch: 32 },
  { label: "5/16\"", diameter: 0.3125, threadsPerInch: 32 },
  { label: "3/8\"", diameter: 0.375, threadsPerInch: 32 },
  { label: "7/16\"", diameter: 0.4375, threadsPerInch: 28 },
  { label: "1/2\"", diameter: 0.5, threadsPerInch: 28 },
  { label: "9/16\"", diameter: 0.5625, threadsPerInch: 24 },
  { label: "5/8\"", diameter: 0.625, threadsPerInch: 24 },
  { label: "11/16\"", diameter: 0.6875, threadsPerInch: 24 },
  { label: "3/4\"", diameter: 0.75, threadsPerInch: 20 },
  { label: "13/16\"", diameter: 0.8125, threadsPerInch: 20 },
  { label: "7/8\"", diameter: 0.875, threadsPerInch: 20 },
  { label: "15/16\"", diameter: 0.9375, threadsPerInch: 20 },
  { label: "1\"", diameter: 1, threadsPerInch: 20 },
  { label: "1 1/16\"", diameter: 1.0625, threadsPerInch: 18 },
  { label: "1 1/8\"", diameter: 1.125, threadsPerInch: 18 },
  { label: "1 3/16\"", diameter: 1.1875, threadsPerInch: 18 },
  { label: "1 1/4\"", diameter: 1.25, threadsPerInch: 18 },
  { label: "1 5/16\"", diameter: 1.3125, threadsPerInch: 18 },
  { label: "1 3/8\"", diameter: 1.375, threadsPerInch: 18 },
  { label: "1 7/16\"", diameter: 1.4375, threadsPerInch: 18 },
  { label: "1 1/2\"", diameter: 1.5, threadsPerInch: 18 },
  { label: "1 9/16\"", diameter: 1.5625, threadsPerInch: 18 },
  { label: "1 5/8\"", diameter: 1.625, threadsPerInch: 18 },
  { label: "1 11/16\"", diameter: 1.6875, threadsPerInch: 18 },
];

const INCH_EXTRA_FINE_SIZES: readonly ThreadSizeSpec[] = INCH_EXTRA_FINE_ROWS.map((row) => {
  const known = INCH_ROWS.find((size) => size.diameter === row.diameter);
  if (known) return inchSpec(known, row.threadsPerInch, "UNEF");
  const diameter = row.diameter * MILLIMETRES_PER_INCH;
  return {
    id: `${row.label}-${row.threadsPerInch} UNEF`,
    system: "inch",
    diameter,
    pitch: MILLIMETRES_PER_INCH / row.threadsPerInch,
    profile: "v",
    ...proportionalHeadSizes(diameter),
  };
});

/** ASME B1.1 constant-pitch 8-thread series (8-UN): 8 threads per inch across all diameters
 *  above 1" (1"-8 is already in UNC). Used on wood lathe spindles, chucks and large bolts;
 *  B1.1 specifies the thread only, so head and nut sizes use proportionalHeadSizes.
 */
const INCH_EIGHT_ROWS: ReadonlyArray<{ label: string; diameter: number }> = [
  { label: "1 1/8\"", diameter: 1.125 },
  { label: "1 1/4\"", diameter: 1.25 },
  { label: "1 3/8\"", diameter: 1.375 },
  { label: "1 1/2\"", diameter: 1.5 },
  { label: "1 3/4\"", diameter: 1.75 },
  { label: "2\"", diameter: 2 },
  { label: "2 1/4\"", diameter: 2.25 },
];

const INCH_EIGHT_SIZES: readonly ThreadSizeSpec[] = INCH_EIGHT_ROWS.map((row) => {
  const diameter = row.diameter * MILLIMETRES_PER_INCH;
  return {
    id: `${row.label}-8 UN`,
    system: "inch",
    diameter,
    pitch: MILLIMETRES_PER_INCH / 8,
    profile: "v",
    ...proportionalHeadSizes(diameter),
  };
});

/**
 * Kopf- und Mutternmasse fuer einen Durchmesser, zu dem keine Norm sie
 * vorgibt: freie Durchmesser und die Rohrgewinde.
 */
function proportionalHeadSizes(diameter: number) {
  return {
    socket: diameter * 0.55,
    headDiameter: diameter * 1.6,
    headHeight: diameter,
    acrossFlats: diameter * 1.6,
    nutHeight: diameter * 0.85,
    countersunkDiameter: diameter * 2,
  };
}

/**
 * Whitworth-Rohrgewinde G (BSPP), zylindrisch, nach ISO 228-1: Fittings,
 * Wasser, Gas, Hydraulik und Pneumatik. Die Groesse ist die Nennweite des
 * Rohrs, nicht der Gewindedurchmesser - G1 misst aussen 33,249 mm. Die
 * Aussendurchmesser stehen hier in Millimetern, wie in der Tabelle der Norm;
 * die Steigung in Gaengen je Zoll.
 *
 * Aufgenommen sind die Groessen der Norm bis G4. Die Zwischengroessen 1 3/8,
 * 1 5/8 und 1 7/8 aus alten britischen Tabellen stehen nicht in ISO 228-1 und
 * fehlen deshalb. Die kegeligen Gewinde R, Rc und Rp nach ISO 7-1 sind eine
 * eigene Sache und gehoeren nicht hierher.
 *
 * ISO 228-1 legt nur das Gewinde fest. Kopf und Mutter bekommen deshalb
 * dieselben Verhaeltnisse wie ein freier Durchmesser.
 */
const PIPE_ROWS: ReadonlyArray<{ label: string; diameter: number; threadsPerInch: number }> = [
  { label: "1/16", diameter: 7.723, threadsPerInch: 28 },
  { label: "1/8", diameter: 9.728, threadsPerInch: 28 },
  { label: "1/4", diameter: 13.157, threadsPerInch: 19 },
  { label: "3/8", diameter: 16.662, threadsPerInch: 19 },
  { label: "1/2", diameter: 20.955, threadsPerInch: 14 },
  { label: "5/8", diameter: 22.911, threadsPerInch: 14 },
  { label: "3/4", diameter: 26.441, threadsPerInch: 14 },
  { label: "7/8", diameter: 30.201, threadsPerInch: 14 },
  { label: "1", diameter: 33.249, threadsPerInch: 11 },
  { label: "1 1/8", diameter: 37.897, threadsPerInch: 11 },
  { label: "1 1/4", diameter: 41.91, threadsPerInch: 11 },
  { label: "1 1/2", diameter: 47.803, threadsPerInch: 11 },
  { label: "1 3/4", diameter: 53.746, threadsPerInch: 11 },
  { label: "2", diameter: 59.614, threadsPerInch: 11 },
  { label: "2 1/4", diameter: 65.71, threadsPerInch: 11 },
  { label: "2 1/2", diameter: 75.184, threadsPerInch: 11 },
  { label: "2 3/4", diameter: 81.534, threadsPerInch: 11 },
  { label: "3", diameter: 87.884, threadsPerInch: 11 },
  { label: "3 1/2", diameter: 100.33, threadsPerInch: 11 },
  { label: "4", diameter: 113.03, threadsPerInch: 11 },
];

const PIPE_SIZES: readonly ThreadSizeSpec[] = PIPE_ROWS.map((row) => ({
  id: `G${row.label}`,
  system: "pipe",
  diameter: row.diameter,
  pitch: MILLIMETRES_PER_INCH / row.threadsPerInch,
  ...proportionalHeadSizes(row.diameter),
  profile: "whitworth",
}));

/**
 * The American tapered pipe thread NPT (ASME B1.20.1, Discussion #1267): 60 degree flanks, flat
 * crests and roots, tapered 1 in 16 on the diameter. The diameter is the pipe's outside diameter,
 * which the thread has at its wide end; the threads per inch are the standard's, 11.5 from 1" to 2".
 * The standard's thread height is 0.8 pitch; at 60 degrees the own profile leaves crest and root a
 * tenth of the pitch, which makes it 0.779 pitch - within the standard's truncation.
 */
const NPT_ROWS: ReadonlyArray<{ label: string; outside: number; threadsPerInch: number }> = [
  { label: "1/16", outside: 0.3125, threadsPerInch: 27 },
  { label: "1/8", outside: 0.405, threadsPerInch: 27 },
  { label: "1/4", outside: 0.54, threadsPerInch: 18 },
  { label: "3/8", outside: 0.675, threadsPerInch: 18 },
  { label: "1/2", outside: 0.84, threadsPerInch: 14 },
  { label: "3/4", outside: 1.05, threadsPerInch: 14 },
  { label: "1", outside: 1.315, threadsPerInch: 11.5 },
  { label: "1 1/4", outside: 1.66, threadsPerInch: 11.5 },
  { label: "1 1/2", outside: 1.9, threadsPerInch: 11.5 },
  { label: "2", outside: 2.375, threadsPerInch: 11.5 },
  { label: "2 1/2", outside: 2.875, threadsPerInch: 8 },
  { label: "3", outside: 3.5, threadsPerInch: 8 },
  { label: "3 1/2", outside: 4, threadsPerInch: 8 },
  { label: "4", outside: 4.5, threadsPerInch: 8 },
];

const NPT_DEPTH_PER_PITCH = 0.779;

const NPT_SIZES: readonly ThreadSizeSpec[] = NPT_ROWS.map((row) => {
  const diameter = Math.round(row.outside * MILLIMETRES_PER_INCH * 1000) / 1000;
  const pitch = MILLIMETRES_PER_INCH / row.threadsPerInch;
  return {
    id: `${row.label}" NPT`,
    system: "pipe",
    diameter,
    pitch,
    ...proportionalHeadSizes(diameter),
    profile: "custom",
    depth: Math.round(pitch * NPT_DEPTH_PER_PITCH * 1000) / 1000,
    flankAngle: 60,
    taper: true,
  };
});

/**
 * Flaschenhaelse (#1079). PCO 1881 ist der 28-mm-Hals der meisten Wasser- und
 * Limoflaschen: eingaengig, 2,7 mm Steigung, aussen 27,4 mm, Kern 24,2 mm, also
 * 1,6 mm tief, mit 15 Grad je Flanke und breiten flachen Kuppen - kein
 * Spitzgewinde, deshalb ein eigenes Profil. Die Zahlen sind die der
 * OpenSCAD-Bibliothek BOSL2 (`pco1881_neck`, `pco1881_cap`), die sie nach der
 * Zeichnung der Norm fuehrt; die Normzeichnung selbst ist nicht frei zu haben.
 * Am Hals laeuft das Gewinde knapp zwei Umdrehungen; wie weit, legt hier die
 * Laenge fest. Kopf und Mutter sind nur der Vollstaendigkeit halber gerechnet.
 *
 * Kanister und Spuelmittelflaschen haben keine solche gemeinsame Norm, jeder
 * Hersteller macht seinen Hals - die gehoeren deshalb nicht hierher.
 */
const BOTTLE_SIZES: readonly ThreadSizeSpec[] = [
  {
    id: "PCO 1881",
    system: "bottle",
    diameter: 27.4,
    pitch: 2.7,
    ...proportionalHeadSizes(27.4),
    profile: "custom",
    depth: 1.6,
    flankAngle: 30,
  },
  /**
   * Der Auslauf von IBC-Containern (Discussion #1094): S60x6, Zeile KS 60 der DIN 6063-1 -
   * eingaengig, 6 mm Steigung, aussen 60 mm, Kern 54 mm, also 3 mm tief, mit 30 Grad
   * zwischen den Flanken. Die Norm zeichnet das Profil ungleichseitig (eine Flanke etwa
   * 10 Grad aus der Senkrechten, die andere dann 20); das eigene Profil hat zwei gleiche
   * Flanken, trifft Tiefe und Winkel und passt mit etwas Spiel.
   */
  {
    id: "S60x6 (IBC)",
    system: "bottle",
    diameter: 60,
    pitch: 6,
    ...proportionalHeadSizes(60),
    profile: "custom",
    depth: 3,
    flankAngle: 30,
  },
];

/** Die Reihen im Groessenmenue: metrisches Regelgewinde, Zoll grob und fein, Rohrgewinde G und NPT, Flaschenhaelse. */
export type ThreadSeries = "metric" | "UNC" | "UNF" | "UNEF" | "8UN" | "G" | "NPT" | "bottle";

/**
 * Was das Groessenmenue zu jeder Reihe zeigt: eine kurze Ueberschrift ueber
 * ihren Groessen - kurz, damit das native Aufklappfeld schmal bleibt - und
 * eine Zeile unter dem Feld mit Beispielen aus dem Alltag, solange eine Groesse
 * dieser Reihe gewaehlt ist.
 */
export const THREAD_SERIES_TEXT = {
  metric: { group: "thread.group.metric", hint: "thread.hint.metric" },
  UNC: { group: "thread.group.UNC", hint: "thread.hint.UNC" },
  UNF: { group: "thread.group.UNF", hint: "thread.hint.UNF" },
  UNEF: { group: "thread.group.UNEF", hint: "thread.hint.UNEF" },
  "8UN": { group: "thread.group.8UN", hint: "thread.hint.8UN" },
  G: { group: "thread.group.G", hint: "thread.hint.G" },
  NPT: { group: "thread.group.NPT", hint: "thread.hint.NPT" },
  bottle: { group: "thread.group.bottle", hint: "thread.hint.bottle" },
} as const satisfies Record<ThreadSeries, { group: MessageKey; hint: MessageKey }>;

export const THREAD_SIZE_GROUPS: ReadonlyArray<{ series: ThreadSeries; sizes: readonly ThreadSizeSpec[] }> = [
  { series: "metric", sizes: METRIC_SIZES },
  { series: "UNC", sizes: INCH_COARSE_SIZES },
  { series: "UNF", sizes: INCH_FINE_SIZES },
  { series: "UNEF", sizes: INCH_EXTRA_FINE_SIZES },
  { series: "8UN", sizes: INCH_EIGHT_SIZES },
  { series: "G", sizes: PIPE_SIZES },
  { series: "NPT", sizes: NPT_SIZES },
  { series: "bottle", sizes: BOTTLE_SIZES },
];

export const THREAD_SIZES: readonly ThreadSizeSpec[] = THREAD_SIZE_GROUPS.flatMap((group) => group.sizes);

/** Die Schraubengewinde - alles ausser den Rohrgewinden. */
const SCREW_SIZES: readonly ThreadSizeSpec[] = [...METRIC_SIZES, ...INCH_COARSE_SIZES, ...INCH_FINE_SIZES];

function pipeSizeAt(diameter: number) {
  return PIPE_SIZES.find((size) => Math.abs(size.diameter - diameter) < SIZE_MATCH_TOLERANCE) ?? null;
}

/**
 * Ob die Steigung als Gaenge je Zoll abgefragt wird. Entschieden wird das am
 * Durchmesser, nicht an der gewaehlten Groesse: so bleibt das Feld stehen,
 * waehrend man die Gangzahl von einem Normwert wegdreht. Auch das
 * Rohrgewinde zaehlt seine Gaenge je Zoll, G wie NPT. (NPT bleibt aus
 * `pipeSizeAt` heraus: 1/16" NPT hat den Durchmesser von 5/16" UNC, und der
 * soll seine Schraubensteigung behalten.)
 */
export function threadUsesInchPitch(diameter: number) {
  return INCH_ROWS.some((row) => Math.abs(row.diameter * MILLIMETRES_PER_INCH - diameter) < SIZE_MATCH_TOLERANCE)
    || INCH_EXTRA_FINE_SIZES.some((size) => Math.abs(size.diameter - diameter) < SIZE_MATCH_TOLERANCE)
    || INCH_EIGHT_SIZES.some((size) => Math.abs(size.diameter - diameter) < SIZE_MATCH_TOLERANCE)
    || pipeSizeAt(diameter) !== null
    || NPT_SIZES.some((size) => Math.abs(size.diameter - diameter) < SIZE_MATCH_TOLERANCE);
}

/** Aus Millimetern Steigung werden Gaenge je Zoll - und zurueck. */
export function pitchToThreadsPerInch(pitch: number) {
  return MILLIMETRES_PER_INCH / Math.max(1e-6, pitch);
}

export function threadsPerInchToPitch(threadsPerInch: number) {
  return MILLIMETRES_PER_INCH / Math.max(0.25, threadsPerInch);
}

function derivedSizeSpec(diameter: number): ThreadSizeSpec {
  const pipe = pipeSizeAt(diameter);
  return {
    id: "",
    system: pipe ? "pipe" : threadUsesInchPitch(diameter) ? "inch" : "metric",
    diameter,
    pitch: defaultThreadPitch(diameter),
    ...proportionalHeadSizes(diameter),
    profile: pipe ? pipe.profile : DEFAULT_THREAD_PROFILE,
  };
}

/** Die Reihe, zu der eine Normgroesse gehoert. */
export function threadSeriesFor(size: ThreadSizeSpec): ThreadSeries | null {
  return THREAD_SIZE_GROUPS.find((group) => group.sizes.includes(size))?.series ?? null;
}

/** Die Normgroesse zu Durchmesser und Steigung, oder nichts bei freien Werten. */
export function threadSizeFor(diameter: number, pitch: number): ThreadSizeSpec | null {
  return THREAD_SIZES.find((size) => (
    Math.abs(size.diameter - diameter) < SIZE_MATCH_TOLERANCE && Math.abs(size.pitch - pitch) < SIZE_MATCH_TOLERANCE
  )) ?? null;
}

/**
 * The standard size a thread is, as the size menu and the bridge name it: diameter and pitch of
 * the size, and tapered as it is (#1267) - a straight thread at an NPT size's measures, or a
 * tapered M6, is no standard size.
 */
export function threadStandardSize(settings: Pick<ThreadSettings, "diameter" | "pitch" | "taper"> & { starts?: number }): ThreadSizeSpec | null {
  // A thread of several starts (#1348) is no standard size, whatever its pitch.
  if ((settings.starts ?? 1) > 1) return null;
  const size = threadSizeFor(settings.diameter, settings.pitch);
  return size && Boolean(size.taper) === settings.taper ? size : null;
}

/** Kopf- und Mutternmasse: aus der Norm, wo der Durchmesser eine ist, sonst gerechnet. */
export function threadSizeSpec(diameter: number, pitch: number): ThreadSizeSpec {
  return threadSizeFor(diameter, pitch) ?? derivedSizeSpec(diameter);
}

/** Die Normgroesse unter ihrem Namen aus dem Menue ("M6", "1/4\"-20 UNC", "G1/2"), oder nichts. */
export function threadSizeById(id: string): ThreadSizeSpec | null {
  return THREAD_SIZES.find((size) => size.id === id) ?? null;
}

/**
 * Das Profil nach der Wahl einer Normgroesse. Die beiden Normprofile tauschen
 * sich gegeneinander aus: eine G-Groesse macht aus dem Spitzgewinde das
 * Whitworth-Profil, eine M-, UNC- oder UNF-Groesse wieder das Spitzgewinde.
 * Ein Trapez- oder Rundprofil hat jemand bewusst fuer den Druck gewaehlt -
 * das bleibt stehen.
 */
export function threadProfileForSize(size: ThreadSizeSpec, current: ThreadProfile): ThreadProfile {
  return current === "v" || current === "whitworth" ? size.profile : current;
}

/**
 * Was die Wahl einer Normgroesse am Gewinde setzt. Ein Flaschenhals bringt sein
 * eigenes Profil mit Tiefe und Flankenwinkel mit, immer - sonst passt der
 * Deckel nicht. Wer von dort zu einer anderen Groesse geht, bekommt deren
 * Normprofil zurueck, denn das eigene Profil war ja das des Halses. Ebenso
 * der Kegel (#1267): eine NPT-Groesse schaltet ihn ein, wer von dort zu einer
 * anderen Groesse geht, bekommt ein gerades Gewinde; sonst bleibt er, wie er ist.
 */
export function threadSizeSettings(size: ThreadSizeSpec, current: ThreadProfile, from: ThreadSizeSpec | null) {
  const profile = size.depth !== undefined
    ? "custom"
    : from?.depth !== undefined && current === "custom" ? size.profile : threadProfileForSize(size, current);
  return {
    diameter: size.diameter,
    pitch: size.pitch,
    profile,
    ...(size.depth !== undefined ? { depth: size.depth } : {}),
    ...(size.flankAngle !== undefined ? { flankAngle: size.flankAngle } : {}),
    ...(size.taper ? { taper: true } : from?.taper ? { taper: false } : {}),
  };
}

/**
 * Die Regelsteigung des naechstgelegenen Normdurchmessers. Gesucht wird unter
 * den Schraubengewinden: die Rohrgewinde reichen von 7,7 bis 113 mm und liegen
 * damit mitten zwischen den Schraubengroessen, und ein freies M9 oder M13
 * bekaeme sonst die Steigung eines Rohrs. Nur wer den Durchmesser einer G-Groesse genau trifft,
 * bekommt deren Steigung.
 */
export function defaultThreadPitch(diameter: number) {
  const pipe = pipeSizeAt(diameter);
  if (pipe) return pipe.pitch;
  let nearest = SCREW_SIZES[0];
  for (const size of SCREW_SIZES) {
    if (Math.abs(size.diameter - diameter) < Math.abs(nearest.diameter - diameter)) nearest = size;
  }
  return nearest.pitch;
}

export function normalizeThreadRole(value?: string): ThreadRole {
  return value === "screw" || value === "nut" || value === "bore" ? value : DEFAULT_THREAD_ROLE;
}

export const THREAD_HEADS: readonly ThreadHead[] = ["cylinder", "countersunk", "hex", "square", "flange", "wing", "knob", "round", "hammer"];

export function normalizeThreadHead(value?: string): ThreadHead {
  return THREAD_HEADS.includes(value as ThreadHead) ? value as ThreadHead : DEFAULT_THREAD_HEAD;
}

/** The outline of a nut (#1131): the head field, which a nut had no use for, says which; the screw heads that are no nut make a hex nut, as every nut was. */
export function threadNutShape(head: ThreadHead): ThreadHead {
  return head === "square" || head === "flange" || head === "wing" || head === "knob" || head === "round" ? head : "hex";
}

/** The heads and nut shapes (#1131) built from outlines in tiers, rather than the hexagon and cylinder of old. */
function outlineShaped(settings: Pick<ThreadSettings, "role" | "head">) {
  if (settings.role === "nut") return threadNutShape(settings.head) !== "hex";
  return settings.role === "screw" && (settings.head === "square" || settings.head === "flange" || settings.head === "wing" || settings.head === "knob" || settings.head === "hammer");
}

/** The flange under a flange nut or head: about 2.2 times the thread wide (ISO 4161), at least half a millimetre round the hexagon's corners, 0.15 of the thread thick. */
function flangeMeasures(diameter: number, acrossFlats: number, height: number) {
  return { radius: Math.max(diameter * 1.1, acrossFlats / Math.sqrt(3) + 0.5), thickness: Math.min(Math.max(0.8, diameter * 0.15), height * 0.4) };
}

/**
 * The body of a nut or the head of a screw of the outline shapes, as tiers up the axis (#1131). A nut stands on its
 * bearing face at y = 0; a screw is built standing on its head, so its free face is at y = 0 and the flange of a flange
 * head lies on top, under the shaft. A wing nut takes the hexagon's width as its hub and wings 2.5 times the thread out;
 * a star knob nut is 5 times the thread across. A screw's collar (#1152), when it has one, is a round tier on top of
 * the head. Null for the shapes built as before.
 */
export function threadOutlineTiers(settings: Pick<ThreadSettings, "role" | "head" | "diameter" | "pitch" | "headDiameter"> & GripMeasures, height: number, headHeight: number, collar?: { radius: number; height: number }): ThreadOutlineTier[] | null {
  if (!outlineShaped(settings)) return null;
  if (settings.role === "screw" && collar && collar.height > 0) {
    const head = threadOutlineTiers(settings, height, headHeight);
    return head && [...head, { from: headHeight, to: headHeight + collar.height, outline: { kind: "round", radius: collar.radius } }];
  }
  const d = settings.diameter;
  if (settings.role === "nut") {
    const acrossFlats = threadSizeSpec(d, settings.pitch).acrossFlats;
    const shape = threadNutShape(settings.head);
    if (shape === "square") return [{ from: 0, to: height, outline: { kind: "square", acrossFlats } }];
    if (shape === "round") return [{ from: 0, to: height, outline: { kind: "round", radius: nutGripSize(settings) / 2 } }];
    if (shape === "wing") return [{ from: 0, to: height, outline: { kind: "wing", hubRadius: acrossFlats / 2, halfSpan: nutGripSize(settings) / 2, halfWidth: (settings.wingWidth ?? defaultThreadWingWidth(settings)) / 2 } }];
    if (shape === "knob") return [{ from: 0, to: height, outline: knobGripOutline(nutGripSize(settings), settings) }];
    const flange = flangeMeasures(d, acrossFlats, height);
    return [
      { from: 0, to: flange.thickness, outline: { kind: "round", radius: flange.radius } },
      { from: flange.thickness, to: height, outline: { kind: "hex", acrossFlats } },
    ];
  }
  const size = settings.headDiameter;
  if (settings.head === "square") return [{ from: 0, to: headHeight, outline: { kind: "square", acrossFlats: size } }];
  if (settings.head === "wing") return [{ from: 0, to: headHeight, outline: wingHeadOutline(d, size, settings.wingWidth ?? defaultThreadWingWidth(settings)) }];
  if (settings.head === "hammer") return [{ from: 0, to: headHeight, outline: { kind: "bar", halfSpan: size / 2, halfWidth: (settings.wingWidth ?? defaultThreadWingWidth(settings)) / 2 } }];
  if (settings.head === "knob") return [{ from: 0, to: headHeight, outline: knobGripOutline(size, settings) }];
  const flange = flangeMeasures(d, size, headHeight);
  return [
    { from: 0, to: headHeight - flange.thickness, outline: { kind: "hex", acrossFlats: size } },
    { from: headHeight - flange.thickness, to: headHeight, outline: { kind: "round", radius: flange.radius } },
  ];
}

/** A wing head: a hub of twice the thread's diameter round the shaft, the bar across `span` and `width` wide. */
function wingHeadOutline(diameter: number, span: number, width: number): ThreadOutline {
  return { kind: "wing", hubRadius: diameter, halfSpan: span / 2, halfWidth: width / 2 };
}

/** The measures of a wing or star knob (Discussion #2498); one left out is the standard one. */
type GripMeasures = { nutSize?: number; wingWidth?: number; knobLobes?: number; knobNotch?: number };

/** A round nut (Discussion #2775) is as wide as the hexagon across flats; a star knob nut and a wing nut's span are five times the thread. */
function defaultNutSize(settings: Pick<ThreadSettings, "head" | "diameter" | "pitch">) {
  return threadNutShape(settings.head) === "round" ? threadSizeSpec(settings.diameter, settings.pitch).acrossFlats : settings.diameter * 5;
}

/** A star knob or round nut's diameter, a wing nut's span, as set or as it comes. */
function nutGripSize(settings: Pick<ThreadSettings, "head" | "diameter" | "pitch"> & GripMeasures) {
  return settings.nutSize ?? defaultNutSize(settings);
}

function knobGripOutline(size: number, settings: GripMeasures): ThreadOutline {
  const lobes = settings.knobLobes ?? KNOB_LOBES;
  const share = settings.knobNotch === undefined || size <= 0 ? Math.min(KNOB_SCALLOP_RADIUS, maxKnobScallopShare(lobes)) : settings.knobNotch / size;
  return knobOutline(size / 2, lobes, share);
}

/** 1.1 times the thread on a wing nut, 1.4 times on a wing head, 1.2 times on a hammer head (Discussion #2836). */
export function defaultThreadWingWidth(settings: Pick<ThreadSettings, "role" | "diameter"> & { head?: ThreadHead }) {
  if (settings.head === "hammer" && settings.role !== "nut") return settings.diameter * 1.2;
  return settings.diameter * (settings.role === "nut" ? 1.1 : 1.4);
}

type GripShape = Pick<ThreadSettings, "role" | "head" | "diameter" | "pitch"> & { headDiameter: number; clearance?: number; chamfer?: number; chamferLow?: number };

/** From a star knob nut's axis to the wall round its bore: the thread, its play, the wider chamfer of its two mouths and 0.4 mm. */
function nutBoreReach(settings: Pick<ThreadSettings, "diameter"> & { clearance?: number; chamfer?: number; chamferLow?: number }) {
  return settings.diameter / 2 + (settings.clearance ?? 0) / 2 + Math.max(settings.chamfer ?? 0, settings.chamferLow ?? 0) + 0.4;
}

/**
 * A wing nut's span clears its hub by a quarter of the hexagon's width; a star knob nut's notches stay outside the wall
 * round its bore. Both go up to eight times the thread, as a head does.
 */
export function threadNutSizeLimits(settings: Pick<ThreadSettings, "head" | "diameter" | "pitch"> & { clearance?: number; chamfer?: number; chamferLow?: number }) {
  const d = settings.diameter;
  // A round nut needs no more than the wall round its bore.
  if (threadNutShape(settings.head) === "round") {
    const min = 2 * nutBoreReach(settings);
    return { min, max: Math.max(min, d * 8) };
  }
  const wanted = threadNutShape(settings.head) === "knob"
    ? (2 * nutBoreReach(settings)) / (KNOB_SCALLOP_CENTER - KNOB_SCALLOP_RADIUS)
    : threadSizeSpec(d, settings.pitch).acrossFlats * 1.25;
  const min = Math.min(d * 5, Math.max(d * 2, wanted));
  return { min, max: d * 8 };
}

export function threadWingWidthLimits(settings: GripShape & { nutSize?: number }) {
  const span = settings.role === "nut" ? nutGripSize(settings) : settings.headDiameter;
  const standard = defaultThreadWingWidth(settings);
  // A hammer head has no hub like a wing's: narrower than the shaft it would leave the thread standing out beside the bar.
  const min = Math.min(standard, settings.role !== "nut" && settings.head === "hammer" ? settings.diameter + 0.4 : Math.max(0.8, settings.diameter * 0.4));
  return { min, max: Math.max(standard, Math.min(settings.diameter * 3, span * 0.8)) };
}

/** The width of a notch in mm: its circle's diameter. On a nut it stops before the wall round the bore. */
export function threadKnobNotchLimits(settings: GripShape & { nutSize?: number; knobLobes?: number }) {
  const size = settings.role === "nut" ? nutGripSize(settings) : settings.headDiameter;
  let share = maxKnobScallopShare(settings.knobLobes ?? KNOB_LOBES);
  if (settings.role === "nut" && size > 0) share = Math.min(share, KNOB_SCALLOP_CENTER - (2 * nutBoreReach(settings)) / size);
  const min = size * MIN_KNOB_SCALLOP_RADIUS;
  return { min, max: Math.max(min, size * share) };
}

export function defaultThreadKnobNotch(settings: GripShape & { nutSize?: number; knobLobes?: number }) {
  const size = settings.role === "nut" ? nutGripSize(settings) : settings.headDiameter;
  const limits = threadKnobNotchLimits(settings);
  return clamp(size * KNOB_SCALLOP_RADIUS, limits.min, limits.max);
}

type GripFields = Pick<ThreadShapeFields, "threadNutSize" | "threadWingWidth" | "threadKnobLobes" | "threadKnobNotch">;

/** The measures of the wings or the knob, in this order: the size bounds the width and the notch, as the points do. */
export function threadGripSettings(shape: GripFields, head: GripShape) {
  const sizeLimits = threadNutSizeLimits(head);
  const nutSize = clamp(finite(shape.threadNutSize, defaultNutSize(head)), sizeLimits.min, sizeLimits.max);
  const sized = { ...head, nutSize };
  const widthLimits = threadWingWidthLimits(sized);
  const wingWidth = clamp(finite(shape.threadWingWidth, defaultThreadWingWidth(head)), widthLimits.min, widthLimits.max);
  const knobLobes = Math.round(clamp(finite(shape.threadKnobLobes, KNOB_LOBES), MIN_KNOB_LOBES, MAX_KNOB_LOBES));
  const knobbed = { ...sized, knobLobes };
  const notchLimits = threadKnobNotchLimits(knobbed);
  const knobNotch = clamp(finite(shape.threadKnobNotch, defaultThreadKnobNotch(knobbed)), notchLimits.min, notchLimits.max);
  return { nutSize, wingWidth, knobLobes, knobNotch };
}

/** The grip fields to store, as the drive's: unset, or set back to the standard measure, they stay unset. */
export function threadGripFields(shape: GripFields, head: GripShape) {
  const resolved = threadGripSettings(shape, head);
  const sizedOnly = threadGripSettings({ threadNutSize: shape.threadNutSize, threadKnobLobes: shape.threadKnobLobes }, head);
  const own = (value: number | undefined, measured: number, normal: number) =>
    value === undefined || Math.abs(measured - normal) < 1e-6 ? undefined : measured;
  return {
    threadNutSize: own(shape.threadNutSize, resolved.nutSize, defaultNutSize(head)),
    threadWingWidth: own(shape.threadWingWidth, resolved.wingWidth, sizedOnly.wingWidth),
    threadKnobLobes: own(shape.threadKnobLobes, resolved.knobLobes, KNOB_LOBES),
    threadKnobNotch: own(shape.threadKnobNotch, resolved.knobNotch, sizedOnly.knobNotch),
  };
}

export function normalizeThreadHand(value?: string): ThreadHand {
  return value === "left" ? "left" : DEFAULT_THREAD_HAND;
}

export function normalizeThreadProfile(value?: string): ThreadProfile {
  return isThreadProfile(value) ? value : DEFAULT_THREAD_PROFILE;
}

export function normalizeThreadDiameter(value?: number) {
  return clamp(finite(value, DEFAULT_THREAD_DIAMETER), MIN_THREAD_DIAMETER, MAX_THREAD_DIAMETER);
}

/**
 * Die Gewindetiefe waechst mit der Steigung. Waere die Steigung zu gross fuer
 * den Durchmesser, faellt der Kernquerschnitt auf null und der Koerper hat
 * keine Mitte mehr - deshalb die obere Grenze am Durchmesser.
 */
export function threadPitchLimits(diameter: number) {
  const normalizedDiameter = normalizeThreadDiameter(diameter);
  return { min: MIN_THREAD_PITCH, max: Math.min(MAX_THREAD_PITCH, normalizedDiameter * 0.75) };
}

export function normalizeThreadPitch(value: number | undefined, diameter: number) {
  const limits = threadPitchLimits(diameter);
  return clamp(finite(value, defaultThreadPitch(normalizeThreadDiameter(diameter))), limits.min, limits.max);
}

/*
 * Starts (#1348): a lead screw such as T8x8 has four threads side by side, each one pitch (2 mm)
 * from the next, and every one of them climbs the lead - starts times the pitch, 8 mm - in a turn.
 * The pitch stays what sets the profile and its depth; only how far a thread climbs in a turn grows.
 * Up to eight starts, and a lead of at most the circumference, so the thread rises at most 45
 * degrees at its outer diameter (Discussion #2770: a steep worm of 12 mm climbs 31 mm a turn with
 * four starts; the limit was half of it before). A tapered thread has one start.
 */
export const DEFAULT_THREAD_STARTS = 1;
export const MIN_THREAD_STARTS = 1;
export const MAX_THREAD_STARTS = 8;

export function threadStartsLimit(diameter: number, pitch: number, taper = false) {
  if (taper) return MIN_THREAD_STARTS;
  const room = Math.floor((Math.PI * normalizeThreadDiameter(diameter)) / Math.max(MIN_THREAD_PITCH, pitch) + 1e-9);
  return clamp(room, MIN_THREAD_STARTS, MAX_THREAD_STARTS);
}

export function normalizeThreadStarts(value: number | undefined, diameter: number, pitch: number, taper = false) {
  const whole = Math.round(finite(value, DEFAULT_THREAD_STARTS));
  return clamp(whole, MIN_THREAD_STARTS, threadStartsLimit(diameter, pitch, taper));
}

/** How far one thread climbs in a turn: the pitch times the starts. */
export function threadLead(settings: Pick<ThreadSettings, "pitch" | "starts">) {
  return settings.pitch * settings.starts;
}

/** Start angle of the helix in degrees, 0 to 359.99; values outside wrap round, positive turns counter-clockwise seen from above. */
export const DEFAULT_THREAD_START_ANGLE = 0;

export function normalizeThreadStartAngle(value?: number) {
  const raw = finite(value, DEFAULT_THREAD_START_ANGLE);
  const wrapped = ((raw % 360) + 360) % 360;
  const rounded = Math.round(wrapped * 100) / 100;
  return rounded >= 360 || rounded === 0 ? 0 : rounded;
}

/**
 * The most play a thread can have. A nut's bore is wider than its thread by the play, and a small free size (1 to
 * 1.8 mm, 2.2 mm) is narrower across its flats than thread plus 1.5 mm: there the bore came out through the flats and
 * the nut's end faces turned over. Such a nut keeps 0.05 mm of wall at its flats. A star knob nut is far wider and a
 * round nut is never narrower than its bore needs: both keep the full play, as every nut from 2.5 mm on does.
 */
export function threadClearanceLimit(nut?: Pick<ThreadSettings, "role" | "head" | "diameter" | "pitch">) {
  if (!nut || nut.role !== "nut" || threadNutShape(nut.head) === "knob" || threadNutShape(nut.head) === "round") return MAX_THREAD_CLEARANCE;
  const room = threadSizeSpec(nut.diameter, nut.pitch).acrossFlats - nut.diameter;
  return clamp(room - 0.1, MIN_THREAD_CLEARANCE, MAX_THREAD_CLEARANCE);
}

/** With the thread it belongs to, the play stays within what that thread's nut has room for (threadClearanceLimit). */
export function normalizeThreadClearance(value?: number, nut?: Pick<ThreadSettings, "role" | "head" | "diameter" | "pitch">) {
  return clamp(finite(value, LEGACY_THREAD_CLEARANCE), MIN_THREAD_CLEARANCE, threadClearanceLimit(nut));
}

export function threadAxialClearanceLimit(pitch: number) {
  return Math.min(MAX_THREAD_AXIAL_CLEARANCE, Math.max(0, pitch) * MAX_AXIAL_CLEARANCE_PER_PITCH);
}

export function normalizeThreadAxialClearance(value: number | undefined, pitch: number) {
  return clamp(finite(value, DEFAULT_THREAD_AXIAL_CLEARANCE), 0, threadAxialClearanceLimit(pitch));
}

export function normalizeThreadFlankAngle(value?: number) {
  return clamp(finite(value, DEFAULT_THREAD_FLANK_ANGLE), MIN_THREAD_FLANK_ANGLE, MAX_THREAD_FLANK_ANGLE);
}

/** The depth of the V thread at this pitch: where an own profile starts out. */
export function defaultThreadDepth(pitch: number) {
  return pitch * V_DEPTH_PER_PITCH;
}

/**
 * How deep an own profile may be: not shallower than a tenth of the pitch, not so deep that the core
 * gets thin (at most 40 % of the diameter), and not so deep that the two flanks take more of the pitch
 * than they should at this angle.
 */
export function threadDepthLimits(pitch: number, diameter: number, flankAngle: number) {
  const run = Math.tan((normalizeThreadFlankAngle(flankAngle) * Math.PI) / 360);
  const byFlank = (pitch * MAX_FLANK_SHARE_PER_PITCH) / (2 * run);
  const min = pitch * MIN_DEPTH_PER_PITCH;
  const max = Math.max(min, Math.min(byFlank, diameter * MAX_DEPTH_PER_DIAMETER));
  return { min, max };
}

export function normalizeThreadDepth(value: number | undefined, pitch: number, diameter: number, flankAngle: number) {
  const limits = threadDepthLimits(pitch, diameter, flankAngle);
  return clamp(finite(value, defaultThreadDepth(pitch)), limits.min, limits.max);
}

/**
 * The own profile as the points of one pitch (see `ThreadProfilePoint`): crest, flank down, root,
 * flank up. The flank runs `depth * tan(angle / 2)` along the axis; what is left of the pitch is
 * shared equally by crest and root.
 */
export function customThreadProfile(pitch: number, depth: number, flankAngle: number): ThreadProfileSpecification {
  const run = Math.tan((normalizeThreadFlankAngle(flankAngle) * Math.PI) / 360);
  const flank = clamp((depth * run) / pitch, 0.001, MAX_FLANK_SHARE_PER_PITCH / 2);
  const flat = (1 - 2 * flank) / 2;
  return {
    depthPerPitch: depth / pitch,
    points: [
      { u: 0, level: 1 },
      { u: flat, level: 1 },
      { u: flat + flank, level: 0 },
      { u: 2 * flat + flank, level: 0 },
    ],
  };
}

export function normalizeThreadBoltClearance(value?: number) {
  return clamp(finite(value, DEFAULT_THREAD_BOLT_CLEARANCE), MIN_THREAD_BOLT_CLEARANCE, MAX_THREAD_BOLT_CLEARANCE);
}

/**
 * Die Fase an den Enden. Bei einem Innengewinde (Mutter, Gewindeloch) reicht
 * genau die Gewindetiefe: der Kegel laeuft unter 45 Grad bis auf den Kern
 * hinunter und entgratet die Muendung, ohne mehr vom Gewinde zu opfern als
 * noetig. Ein freies Gewindeende (Stange, Schraubenspitze) braucht mehr, um
 * beim Einfaedeln in ein Gegengewinde wirklich zu fuehren statt nur die
 * Kante zu brechen - eine volle Steigung, angelehnt an genormte
 * Schraubenspitzen (z. B. ISO 4753), reicht spuerbar unter den Kern und
 * druckt sich damit auch als richtiger Kegel statt als Messerkante.
 */
export function defaultThreadChamfer(pitch: number, profile: ThreadProfile = DEFAULT_THREAD_PROFILE, role: ThreadRole = DEFAULT_THREAD_ROLE) {
  if (role === "nut" || role === "bore") return pitch * threadProfileSpec(profile).depthPerPitch;
  return pitch;
}

export function threadChamferLimits(settings: Pick<ThreadSettings, "role" | "diameter" | "pitch"> & { clearance?: number }) {
  if (settings.role === "nut") {
    const spec = threadSizeSpec(settings.diameter, settings.pitch);
    // Die Ansenkung darf die Schluesselflaeche nicht durchbrechen.
    const radialRoom = Math.max(0, spec.acrossFlats / 2 - settings.diameter / 2);
    const room = radialRoom * 0.7;
    // The play widens the bore, and the mouth with it: past the flats less 0.05 mm the nut's end face turned over. The
    // 70 % above leave room for a play up to 0.6 times the room, so a nut as it was stored keeps its chamfer.
    const pastPlay = Math.max(0, radialRoom - (settings.clearance ?? 0) / 2 - 0.05);
    return { min: 0, max: Math.min(Math.max(0.05, Math.min(settings.pitch * 3, room)), pastPlay) };
  }
  return { min: 0, max: Math.max(0.05, Math.min(settings.pitch * 3, settings.diameter / 3)) };
}

export function normalizeThreadChamfer(value: number | undefined, settings: Pick<ThreadSettings, "role" | "diameter" | "pitch" | "profile"> & { clearance?: number }) {
  const limits = threadChamferLimits(settings);
  return clamp(finite(value, defaultThreadChamfer(settings.pitch, settings.profile, settings.role)), limits.min, limits.max);
}

/**
 * Die Spaltenzahl bleibt durch sechs teilbar, damit die Ecken von
 * Sechskantkopf, Mutter und Innensechskant auf Stuetzpunkte fallen und die
 * Flaechen dazwischen wirklich eben sind.
 */
export function normalizeThreadQuality(value?: number) {
  const rounded = Math.round(clamp(finite(value, DEFAULT_THREAD_QUALITY), MIN_THREAD_QUALITY, MAX_THREAD_QUALITY) / 6) * 6;
  return clamp(rounded, MIN_THREAD_QUALITY, MAX_THREAD_QUALITY);
}

/**
 * From this diameter a thread needs more columns than the default 48: the flat sides of a nut's bore reach in towards the
 * rod by `r * (1 - cos(pi / columns))`, and steep flanks lose a larger share of their normal play (0.2 mm diametral = 0.05 mm
 * normal on 60 deg V, 0.027 mm on 30 deg trapezoid). Measured at play 0.2 across all five profiles:
 * - V (60 deg) and Whitworth (55 deg) keep >= 0.017 mm below 60 mm and touch at 93-94 mm -> 60 mm.
 * - Trapezoidal (30 deg) drops below 0.01 mm from Tr40x7 (and unchamfered P=6 overlaps from 40-58 mm) -> 40 mm.
 * - Round (shallow cosine) keeps ~0.019 mm up to 70 mm and touches at 94 mm -> 70 mm.
 * - Custom follows its flank angle: 30 mm at <= 20 deg, 40 mm below 45 deg (30 deg bottle/trapezoid), 60 mm from 45 deg.
 * 96 columns leave every profile free up to 160 mm; above that the columns grow with the square root of the diameter, which
 * keeps the flat sides as close to the circle as at 160 mm (0.04 mm).
 */
export const LARGE_THREAD_DIAMETER = 60;

/** The diameter from which a new thread of this profile (and flank angle for `custom`) steps up to 96 columns. */
export function largeThreadDiameter(profile: ThreadProfile = DEFAULT_THREAD_PROFILE, flankAngle: number = DEFAULT_THREAD_FLANK_ANGLE) {
  const kind = normalizeThreadProfile(profile);
  if (kind === "trapezoidal") return 40;
  if (kind === "round") return 70;
  if (kind === "custom") {
    const angle = normalizeThreadFlankAngle(flankAngle);
    return angle <= 20 + 1e-9 ? 30 : angle < 45 - 1e-9 ? 40 : LARGE_THREAD_DIAMETER;
  }
  return LARGE_THREAD_DIAMETER;
}

/** 96 columns up to 160 mm, more above, in steps of twelve so that a corner stands on each axis. */
function largeThreadQuality(diameter: number) {
  const needed = Math.ceil((LARGE_THREAD_QUALITY * Math.sqrt(Math.max(1, diameter / THREAD_DIAMETER_SLIDER_MAX))) / 12 - 1e-9) * 12;
  return clamp(needed, LARGE_THREAD_QUALITY, MAX_THREAD_QUALITY);
}

/** The quality a thread takes from its nominal diameter and profile while none is chosen; a rod and its nut have the same one. */
export function threadQualityForDiameter(diameter: number, profile: ThreadProfile = DEFAULT_THREAD_PROFILE, flankAngle: number = DEFAULT_THREAD_FLANK_ANGLE) {
  return diameter >= largeThreadDiameter(profile, flankAngle) - 1e-9 ? largeThreadQuality(diameter) : DEFAULT_THREAD_QUALITY;
}

/** The columns of a thread: by its diameter and profile while its quality follows them (`threadQualityAuto`), else as stored. */
function threadShapeQuality(
  shape: Pick<ThreadShapeFields, "threadQuality" | "threadQualityAuto">,
  diameter: number,
  profile: ThreadProfile = DEFAULT_THREAD_PROFILE,
  flankAngle: number = DEFAULT_THREAD_FLANK_ANGLE,
) {
  return shape.threadQualityAuto === true ? threadQualityForDiameter(diameter, profile, flankAngle) : normalizeThreadQuality(shape.threadQuality);
}

/**
 * The fields to store for a quality that was chosen, or left alone (`undefined`), on a thread of this diameter and profile.
 * On a thread that follows them, or did before another quality was chosen, the automatic value goes back to following; one
 * saved before (no `threadQualityAuto`) only ever has its number.
 */
export function threadQualityFields(
  shape: Pick<ThreadShapeFields, "threadQuality" | "threadQualityAuto">,
  chosen: number | undefined,
  diameter: number,
  profile: ThreadProfile = DEFAULT_THREAD_PROFILE,
  flankAngle: number = DEFAULT_THREAD_FLANK_ANGLE,
): Pick<ThreadShapeFields, "threadQuality" | "threadQualityAuto"> {
  if (chosen === undefined) return { threadQuality: threadShapeQuality(shape, diameter, profile, flankAngle), ...(shape.threadQualityAuto === undefined ? {} : { threadQualityAuto: shape.threadQualityAuto }) };
  const quality = normalizeThreadQuality(chosen);
  return { threadQuality: quality, ...(shape.threadQualityAuto === undefined ? {} : { threadQualityAuto: quality === threadQualityForDiameter(diameter, profile, flankAngle) }) };
}

export type ThreadShapeFields = {
  threadRole?: ThreadRole;
  threadHead?: ThreadHead;
  threadHand?: ThreadHand;
  threadProfile?: ThreadProfile;
  threadTaper?: boolean;
  threadDiameter?: number;
  threadPitch?: number;
  /** Starts (#1348): threads side by side, each one pitch from the next; 1 when absent. */
  threadStarts?: number;
  /** Start angle of the helix in degrees (0 to 359.99); 0 when absent. */
  threadStartAngle?: number;
  threadClearance?: number;
  threadBoltClearance?: number;
  threadAxialClearance?: number;
  threadDepth?: number;
  threadFlankAngle?: number;
  threadQuality?: number;
  /** New threads: true while the quality follows the diameter, false once one was chosen; missing on a thread saved before, which keeps its number. */
  threadQualityAuto?: boolean;
  threadHeadHeight?: number;
  threadChamfer?: number;
  threadChamferBottom?: number;
  threadHeadChamfer?: number;
  threadHeadDiameter?: number;
  threadNutSize?: number;
  threadWingWidth?: number;
  threadKnobLobes?: number;
  threadKnobNotch?: number;
  threadDrive?: ThreadDrive;
  threadDriveSize?: number;
  threadDriveDepth?: number;
  threadCollarHeight?: number;
  threadCollarDiameter?: number;
};

export type ThreadSettings = {
  role: ThreadRole;
  head: ThreadHead;
  hand: ThreadHand;
  profile: ThreadProfile;
  /** Tapered 1 in 16 on the diameter, as the pipe thread NPT (Discussion #1267); `diameter` is then the wide end's. */
  taper: boolean;
  diameter: number;
  /** The distance from one thread to the next, which sets the profile; a thread climbs `pitch * starts` in a turn. */
  pitch: number;
  /** Threads side by side (#1348), 1 to 8. */
  starts: number;
  /** Start angle of the helix in degrees (0 to 359.99). */
  startAngle: number;
  clearance: number;
  boltClearance: number;
  /** Play along the axis for a nut or tapped hole, in mm (#256). */
  axialClearance: number;
  /** Own profile only: the depth in mm and the included flank angle in degrees. */
  depth: number;
  flankAngle: number;
  quality: number;
  headHeight: number;
  chamfer: number;
  /** The chamfer at the bottom end (a screw has none there: the head sits on it). */
  chamferLow: number;
  headChamfer: number;
  /** Screw only (#1052): head diameter (across flats on a hex head), the drive, its size and depth. */
  headDiameter: number;
  drive: ThreadDrive;
  driveSize: number;
  driveDepth: number;
  /** Wing and star knob (Discussion #2498): a nut's span or diameter, the wings' width, the knob's points and the width of a notch. */
  nutSize: number;
  wingWidth: number;
  knobLobes: number;
  knobNotch: number;
  /** Screw (#1152): the round collar between head and thread; nut (#1175): the round collar on its top face. Its height (0 for none) and diameter. */
  collarHeight: number;
  collarDiameter: number;
};

export function threadSettings(shape: ThreadShapeFields): ThreadSettings {
  const diameter = normalizeThreadDiameter(shape.threadDiameter);
  const head: HeadShape = {
    role: normalizeThreadRole(shape.threadRole),
    head: normalizeThreadHead(shape.threadHead),
    diameter,
    pitch: normalizeThreadPitch(shape.threadPitch, diameter),
  };
  // "round" is a nut's shape only; a screw made from such a nut has the cylinder head.
  if (head.role === "screw" && head.head === "round") head.head = "cylinder";
  const profile = normalizeThreadProfile(shape.threadProfile);
  const clearance = normalizeThreadClearance(shape.threadClearance, head);
  const headHeight = normalizeThreadHeadHeight(shape.threadHeadHeight, head);
  // A nut's chamfers, collar and outer chamfer are bounded by its bore as it is cut, play included.
  const chamferShape = { role: head.role, diameter: head.diameter, pitch: head.pitch, profile, clearance };
  const chamfer = normalizeThreadChamfer(shape.threadChamfer, chamferShape);
  // Without a value of its own the bottom end has what the top has, as it always did.
  const chamferLow = normalizeThreadChamfer(shape.threadChamferBottom ?? shape.threadChamfer, chamferShape);
  const drive = threadDriveSettings(shape, { ...head, headHeight });
  const grip = threadGripSettings(shape, { ...head, headDiameter: drive.headDiameter, clearance, chamfer, chamferLow });
  const collar = threadCollarSettings(shape, { ...head, headHeight, headDiameter: drive.headDiameter, clearance, chamfer, ...grip });
  const flankAngle = normalizeThreadFlankAngle(shape.threadFlankAngle);
  const quality = threadShapeQuality(shape, head.diameter, profile, flankAngle);
  return {
    ...head,
    hand: normalizeThreadHand(shape.threadHand),
    profile,
    taper: shape.threadTaper === true,
    starts: normalizeThreadStarts(shape.threadStarts, head.diameter, head.pitch, shape.threadTaper === true),
    startAngle: normalizeThreadStartAngle(shape.threadStartAngle),
    clearance,
    boltClearance: normalizeThreadBoltClearance(shape.threadBoltClearance),
    axialClearance: normalizeThreadAxialClearance(shape.threadAxialClearance, head.pitch),
    depth: normalizeThreadDepth(shape.threadDepth, head.pitch, head.diameter, shape.threadFlankAngle ?? DEFAULT_THREAD_FLANK_ANGLE),
    flankAngle,
    quality,
    headHeight,
    chamfer,
    chamferLow,
    // Die Aussenfase kennt ihre Grenze erst, wenn Kopfhoehe und Ansenkung
    // feststehen - bei der Mutter frisst die Ansenkung von innen mit.
    headChamfer: normalizeThreadHeadChamfer(shape.threadHeadChamfer, { ...head, headHeight, ...drive, clearance, chamfer, chamferLow, profile, ...collar, quality }),
    ...drive,
    ...grip,
    ...collar,
  };
}

/**
 * Head diameter and drive, in this order: the drive must fit the head, and
 * the head chamfer (worked out after) must leave the drive's mouth standing.
 */
export function threadDriveSettings(shape: Pick<ThreadShapeFields, "threadHeadDiameter" | "threadDrive" | "threadDriveSize" | "threadDriveDepth"> & GripFields, head: HeadSizeShape) {
  const headDiameter = normalizeThreadHeadDiameter(shape.threadHeadDiameter, head);
  const drive = normalizeThreadDrive(shape.threadDrive, head.head);
  const driveDepth = normalizeThreadDriveDepth(shape.threadDriveDepth, { ...head, drive });
  // A drive must fit a wing or star knob head as it is shaped (Discussion #2498).
  const { wingWidth, knobLobes, knobNotch } = threadGripSettings(shape, { ...head, headDiameter });
  const driveSize = normalizeThreadDriveSize(shape.threadDriveSize, { ...head, headDiameter, drive, driveDepth, wingWidth, knobLobes, knobNotch });
  return { headDiameter, drive, driveSize, driveDepth };
}

/**
 * The drive fields to store: a value that was set stays, checked against the
 * head it now sits on; one left unset, or set back to the standard measure,
 * stays unset and goes on following the size.
 */
export function threadDriveFields(shape: Pick<ThreadShapeFields, "threadHeadDiameter" | "threadDrive" | "threadDriveSize" | "threadDriveDepth"> & GripFields, head: HeadSizeShape) {
  const resolved = threadDriveSettings(shape, head);
  const { threadWingWidth, threadKnobLobes, threadKnobNotch } = shape;
  const standard = threadDriveSettings({ threadDrive: resolved.drive, threadWingWidth, threadKnobLobes, threadKnobNotch }, head);
  const own = (value: number | undefined, measured: number, normal: number) =>
    value === undefined || Math.abs(measured - normal) < 1e-6 ? undefined : measured;
  return {
    threadHeadDiameter: own(shape.threadHeadDiameter, resolved.headDiameter, standard.headDiameter),
    threadDrive: shape.threadDrive === undefined ? undefined : resolved.drive,
    threadDriveSize: own(shape.threadDriveSize, resolved.driveSize, standard.driveSize),
    threadDriveDepth: own(shape.threadDriveDepth, resolved.driveDepth, standard.driveDepth),
  };
}

/**
 * Innengewinde (Mutter, Gewindeloch) werden um ihr Spiel weiter, Aussengewinde
 * (Stange, Schraube) um ihr eigenes Bolzenspiel duenner - fuer einen gedruckten
 * Bolzen in einer Metallmutter, die selbst kein Spiel hat.
 */
function radialAllowance(settings: Pick<ThreadSettings, "role" | "diameter" | "clearance" | "boltClearance">) {
  if (settings.role === "bore" || settings.role === "nut") return settings.clearance / 2;
  // Keep at least 0.1 mm of outer diameter so major > minor (0.02) and natural width stays positive.
  const effectiveBoltClearance = Math.min(settings.boltClearance, Math.max(0, settings.diameter - 0.1));
  return -effectiveBoltClearance / 2;
}

type HeadShape = Pick<ThreadSettings, "role" | "head" | "diameter" | "pitch">;

/** Die Kopfhoehe nach Norm, gemessen von der Aufstandsflaeche bis zum Schaftbeginn. */
export function defaultThreadHeadHeight(settings: HeadShape) {
  if (settings.role !== "screw") return 0;
  const spec = threadSizeSpec(settings.diameter, settings.pitch);
  if (settings.head === "countersunk") return (spec.countersunkDiameter - settings.diameter) / 2;
  if (settings.head === "hex" || settings.head === "square") return spec.headHeight * 0.7;
  if (settings.head === "flange") return spec.headHeight * 0.8;
  if (settings.head === "wing" || settings.head === "knob") return settings.diameter * 1.2;
  if (settings.head === "hammer") return settings.diameter * 0.6;
  return spec.headHeight;
}

/**
 * Whether the head still has its standard height, so that it follows another size. Countersunk heads from M14 to M20 were
 * twice the thread wide before they went by DIN 7991: one of those in a stored design keeps its measure and still follows.
 */
export function threadHeadFollowsStandard(settings: HeadShape & Pick<ThreadSettings, "headHeight">) {
  const is = (height: number) => Math.abs(settings.headHeight - height) < 1e-6;
  if (is(defaultThreadHeadHeight(settings))) return true;
  const size = threadSizeFor(settings.diameter, settings.pitch);
  return settings.role === "screw" && settings.head === "countersunk" && size?.system === "metric" && size.diameter >= 14 && is(settings.diameter / 2);
}

/**
 * The head height after a change from `before` to `next`: a head of its standard height follows another role, head shape
 * or size. Any other change leaves it, so a stored head of the former measure does not shrink when a colour is set.
 */
export function threadHeadHeightAfter(before: HeadShape & Pick<ThreadSettings, "headHeight">, next: HeadShape & Pick<ThreadSettings, "headHeight">) {
  const sameHead = before.role === next.role && before.head === next.head
    && Math.abs(before.diameter - next.diameter) < 1e-9 && Math.abs(before.pitch - next.pitch) < 1e-9;
  return normalizeThreadHeadHeight(sameHead || !threadHeadFollowsStandard(before) ? next.headHeight : defaultThreadHeadHeight(next), next);
}

export function threadHeadHeightLimits(settings: HeadShape) {
  return { min: 0.2, max: Math.max(1, settings.diameter * 3) };
}

export function normalizeThreadHeadHeight(value: number | undefined, settings: HeadShape) {
  if (settings.role !== "screw") return 0;
  const limits = threadHeadHeightLimits(settings);
  return clamp(finite(value, defaultThreadHeadHeight(settings)), limits.min, limits.max);
}

/**
 * Der Senkkopf ist ein 90-Grad-Kegel, also haengen Durchmesser und Hoehe
 * aneinander: wer den Kopf flacher zieht, macht ihn zwangslaeufig kleiner.
 * Zylinder- und Sechskantkopf behalten ihren Durchmesser.
 */
export function threadHeadDiameter(settings: Pick<ThreadSettings, "role" | "head" | "diameter" | "pitch" | "headHeight"> & { headDiameter?: number }) {
  if (settings.head === "countersunk") return settings.diameter + settings.headHeight * 2;
  if (settings.head === "hex") return threadSizeSpec(settings.diameter, settings.pitch).headDiameter;
  return settings.headDiameter ?? threadSizeSpec(settings.diameter, settings.pitch).headDiameter;
}

type HeadSizeShape = HeadShape & Pick<ThreadSettings, "headHeight"> & GripMeasures;

/**
 * Wie breit der Kopf nach Norm ist (#1052): beim Zylinderkopf sein
 * Durchmesser, beim Sechskantkopf die Schluesselweite. Den Senkkopf legt
 * seine Hoehe fest - ein 90-Grad-Kegel hat keinen zweiten freien Wert.
 */
export function defaultThreadHeadDiameter(settings: HeadSizeShape) {
  const spec = threadSizeSpec(settings.diameter, settings.pitch);
  if (settings.head === "countersunk") return settings.diameter + settings.headHeight * 2;
  // A wing head's span and a star knob's diameter: five times the thread, like a DIN 6336 star knob.
  if (settings.head === "wing" || settings.head === "knob") return settings.diameter * 5;
  // A hammer head's length across the shank (Discussion #2836): 2.4 times the thread, the bar of a T-slot bolt.
  if (settings.head === "hammer") return settings.diameter * 2.4;
  return settings.head === "hex" || settings.head === "square" || settings.head === "flange" ? spec.acrossFlats : spec.headDiameter;
}

export function threadHeadDiameterLimits(settings: HeadSizeShape) {
  if (settings.head === "countersunk") {
    const fixed = defaultThreadHeadDiameter(settings);
    return { min: fixed, max: fixed };
  }
  // A wing head under 2.4 times the thread would leave no wing beyond its hub, a star knob under twice no scallops round the shaft.
  if (settings.head === "wing") return { min: settings.diameter * 2.4, max: settings.diameter * 8 };
  if (settings.head === "knob") return { min: settings.diameter * 2, max: settings.diameter * 8 };
  // A hammer head shorter than 1.6 times the thread would hardly stand out beyond the shaft.
  if (settings.head === "hammer") return { min: settings.diameter * 1.6, max: settings.diameter * 8 };
  return { min: settings.diameter + 0.4, max: Math.max(settings.diameter + 1, settings.diameter * 4) };
}

export function normalizeThreadHeadDiameter(value: number | undefined, settings: HeadSizeShape) {
  if (settings.head === "countersunk") return defaultThreadHeadDiameter(settings);
  const limits = threadHeadDiameterLimits(settings);
  return clamp(finite(value, defaultThreadHeadDiameter(settings)), limits.min, limits.max);
}

/**
 * How far the head reaches from the axis everywhere round its face towards the shaft: a collar (#1152) stays within
 * it, so the step from head to collar faces up and prints on the head. A star knob's scallops and a wing head's hub
 * limit it; a flange head's flange lies on top.
 */
function headInscribedRadius(settings: HeadSizeShape & { headDiameter: number }) {
  // A nut's collar stands on its top face: the hexagon, square or flange nut's hex part and a wing nut's hub reach
  // half the width across flats, a star knob nut its scallops as the knob head does.
  if (settings.role === "nut") {
    if (threadNutShape(settings.head) === "round") return nutGripSize(settings) / 2;
    if (threadNutShape(settings.head) === "knob") {
      const outline = knobGripOutline(nutGripSize(settings), settings);
      return outline.kind === "knob" ? outline.scallopCenter - outline.scallopRadius : nutGripSize(settings) / 2;
    }
    return threadSizeSpec(settings.diameter, settings.pitch).acrossFlats / 2;
  }
  if (settings.head === "knob") {
    const outline = knobGripOutline(settings.headDiameter, settings);
    return outline.kind === "knob" ? outline.scallopCenter - outline.scallopRadius : settings.headDiameter / 2;
  }
  // The hub of `wingHeadOutline`: its bar is narrower.
  if (settings.head === "wing") return settings.diameter;
  // The bar's narrow side: half the width on each side of the axis.
  if (settings.head === "hammer") return (settings.wingWidth ?? defaultThreadWingWidth(settings)) / 2;
  if (settings.head === "flange") return flangeMeasures(settings.diameter, settings.headDiameter, settings.headHeight).radius;
  return settings.headDiameter / 2;
}

/**
 * A collar under a countersunk head would hold it out of its countersink, so that head has none. A nut takes it on its
 * top face, narrower than the nut so it prints on it without supports (Discussion #1175).
 */
function takesCollar(settings: Pick<ThreadSettings, "role" | "head">) {
  return settings.role === "nut" || (settings.role === "screw" && settings.head !== "countersunk");
}

export function threadCollarHeightLimits(settings: HeadShape) {
  if (!takesCollar(settings)) return { min: 0, max: 0 };
  return { min: 0, max: Math.max(2, settings.diameter * 4) };
}

export function normalizeThreadCollarHeight(value: number | undefined, settings: HeadShape) {
  const limits = threadCollarHeightLimits(settings);
  const height = clamp(finite(value, 0), limits.min, limits.max);
  // A sliver of collar would only leave a step a slicer cannot print.
  return height < 0.05 ? 0 : height;
}

/**
 * Wider than the thread by 0.4 mm, and 0.4 mm narrower than the head where it is narrowest. A nut's collar is
 * walled round the thread's crests and the bore's chamfer, so it is at least 1.3 times the thread plus 0.4 mm.
 */
type CollarShape = HeadSizeShape & { headDiameter: number; clearance?: number; chamfer?: number };

export function threadCollarDiameterLimits(settings: CollarShape) {
  const widest = headInscribedRadius(settings) * 2;
  if (settings.role === "nut") {
    // The collar's top face runs from the bore's mouth outwards: the mouth is the thread, its play and the top chamfer on
    // both sides. A collar narrower than that turned the face over; it stays 0.1 mm wider, as far as the nut's face reaches.
    // On a nut under about 1.33 mm, 1.3 times the thread plus 0.4 mm is wider than its flats and turned the collar's
    // top face over (Runde 17): there the walled minimum stops 0.05 mm within the flats. Every larger nut is as before.
    const mouth = settings.diameter + (settings.clearance ?? 0) + 2 * (settings.chamfer ?? 0);
    const walled = settings.diameter * 1.3 + 0.4;
    // Never closer than 0.05 mm to the rim: a round nut's rim is a polygon, whose edges lie a little inside its circle.
    const round = threadNutShape(settings.head) === "round";
    const min = Math.max(round || walled >= widest ? Math.min(walled, widest - 0.05) : walled, Math.min(widest, mouth + 0.1));
    return { min, max: Math.max(min, widest - 0.4) };
  }
  // A small star knob's notches come closer to the shaft than that (Discussion #2498): the collar stays within them.
  const min = settings.diameter + 0.4 <= widest ? settings.diameter + 0.4 : widest - 0.05;
  return { min, max: Math.max(min, widest - 0.4) };
}

/** Twice the thread, as a spacer under a star knob or a shoulder under a head would be. */
export function defaultThreadCollarDiameter(settings: CollarShape) {
  const limits = threadCollarDiameterLimits(settings);
  return clamp(settings.diameter * 2, limits.min, limits.max);
}

export function normalizeThreadCollarDiameter(value: number | undefined, settings: CollarShape) {
  const limits = threadCollarDiameterLimits(settings);
  return clamp(finite(value, defaultThreadCollarDiameter(settings)), limits.min, limits.max);
}

/** The collar (#1152), after the head's width, which bounds it: its height and diameter. */
export function threadCollarSettings(shape: Pick<ThreadShapeFields, "threadCollarHeight" | "threadCollarDiameter">, head: CollarShape) {
  return {
    collarHeight: normalizeThreadCollarHeight(shape.threadCollarHeight, head),
    collarDiameter: normalizeThreadCollarDiameter(shape.threadCollarDiameter, head),
  };
}

/** The collar fields to store, as the drive's: a diameter set back to the standard measure stays unset and follows the size. */
export function threadCollarFields(shape: Pick<ThreadShapeFields, "threadCollarHeight" | "threadCollarDiameter">, head: CollarShape) {
  const resolved = threadCollarSettings(shape, head);
  const standard = defaultThreadCollarDiameter(head);
  return {
    threadCollarHeight: shape.threadCollarHeight === undefined ? undefined : resolved.collarHeight,
    threadCollarDiameter: shape.threadCollarDiameter === undefined || Math.abs(resolved.collarDiameter - standard) < 1e-6 ? undefined : resolved.collarDiameter,
  };
}

/** A hex, square or flange head comes without a drive (a spanner takes it from outside), and so do a wing head and a star knob (turned by hand); the cylinder and countersunk heads with a hex socket, as they always did. */
export function defaultThreadDrive(head: ThreadHead): ThreadDrive {
  return head === "cylinder" || head === "countersunk" ? "hex" : "none";
}

export function normalizeThreadDrive(value: string | undefined, head: ThreadHead): ThreadDrive {
  return THREAD_DRIVES.includes(value as ThreadDrive) ? value as ThreadDrive : defaultThreadDrive(head);
}

type DriveShape = HeadSizeShape & { drive: ThreadDrive };

/** So tief wie bisher der Innensechskant: 60 % des Kopfes, hoechstens gut der halbe Durchmesser. */
export function defaultThreadDriveDepth(settings: DriveShape) {
  if (settings.role !== "screw" || settings.drive === "none") return 0;
  return Math.min(settings.headHeight * 0.6, settings.diameter * 0.55);
}

/** Unter dem Antrieb bleibt ein Zehntel des Kopfes stehen; tiefer liefe er in den Schaft. */
export function threadDriveDepthLimits(settings: DriveShape) {
  return { min: 0, max: settings.role === "screw" && settings.drive !== "none" ? settings.headHeight * 0.9 : 0 };
}

export function normalizeThreadDriveDepth(value: number | undefined, settings: DriveShape) {
  const limits = threadDriveDepthLimits(settings);
  return clamp(finite(value, defaultThreadDriveDepth(settings)), limits.min, limits.max);
}

/** Torx (ISO 10664): inner over outer diameter, and the lobe radius over the outer diameter. */
const TORX_INNER_PER_SIZE = 0.72;
const TORX_LOBE_PER_SIZE = 0.08;
/** Phillips: the width of each arm of the cross over its span. */
const PHILLIPS_ARM_PER_SIZE = 0.25;
/** Slot: its width over its length - wide enough for a coin on the larger sizes (#1052). */
const SLOT_WIDTH_PER_SIZE = 0.2;
/**
 * Robertson (square, as in Canada): the square across flats of #00 to #4 and
 * the largest screw diameter each takes - #00 on #2 (2.18 mm), #0 on #4, #1 on
 * #7, #2 on #10, #3 on 1/4", #4 on 3/8". A screw between two takes the bit of
 * the nearer one, so M3 gets #0, M4 and M5 #2, M6 #3, M8 #4.
 */
const ROBERTSON_SIZES: ReadonlyArray<{ upTo: number; square: number }> = [
  { upTo: 2.35, square: 1.3 },
  { upTo: 3.0, square: 1.79 },
  { upTo: 3.99, square: 2.3 },
  { upTo: 5.16, square: 2.84 },
  { upTo: 7.14, square: 3.36 },
  { upTo: Number.POSITIVE_INFINITY, square: 4.83 },
];

/**
 * The size a drive is given by: hex socket across flats, Torx outer
 * diameter, Phillips span of the cross, slot length, Robertson square across
 * flats. The defaults follow the hex socket of the size, without room for a
 * bit, as saved screws have them (a real one gets its room from
 * THREAD_DRIVE_BITS); PH2 on M4 is about 4 mm; Robertson follows its own sizes. A slot runs as far across the head as it may: asked for
 * more than any head holds, it is cut back to the limit.
 */
export function defaultThreadDriveSize(settings: DriveShape) {
  if (settings.drive === "slot") return Number.POSITIVE_INFINITY;
  if (settings.drive === "robertson") return ROBERTSON_SIZES.find((size) => settings.diameter <= size.upTo)!.square;
  const socket = threadSizeSpec(settings.diameter, settings.pitch).socket;
  if (settings.drive === "torx") return socket * 1.11;
  if (settings.drive === "phillips") return socket * 1.3;
  return socket;
}

/** How far out from the axis a drive of this size reaches. */
export function threadDriveRadius(drive: ThreadDrive, size: number) {
  if (drive === "hex") return size / Math.sqrt(3);
  if (drive === "torx") return size / 2;
  if (drive === "phillips") return Math.hypot(size / 2, (size * PHILLIPS_ARM_PER_SIZE) / 2);
  if (drive === "slot") return Math.hypot(size / 2, (size * SLOT_WIDTH_PER_SIZE) / 2);
  if (drive === "robertson") return size / Math.SQRT2;
  return 0;
}

type DrivenHead = DriveShape & { headDiameter: number; driveDepth: number };

/** Radius of the head's free face, or across its flats on a hex head; a countersunk head's where the drive ends. */
function driveFaceRadius(settings: DrivenHead) {
  const face = settings.headDiameter / 2;
  return settings.head === "countersunk"
    ? face + (settings.diameter / 2 - face) * (settings.headHeight > 0 ? settings.driveDepth / settings.headHeight : 1)
    : face;
}

/**
 * Der Antrieb muss im Kopf Platz haben, auch an seinem Boden: der Senkkopf
 * wird nach oben schmaler. Ein Rand von einem Zehntel bleibt stehen.
 */
export function threadDriveSizeLimits(settings: DrivenHead) {
  if (settings.role !== "screw" || settings.drive === "none") return { min: 0, max: 0 };
  const room = driveFaceRadius(settings);
  const reach = threadDriveRadius(settings.drive, 1);
  // A star knob's scallops and a wing head's bar reach less far than half the head's width nearly all the way round.
  const outline = settings.head === "knob" || settings.head === "wing" || settings.head === "hammer" ? threadOutlineTiers(settings, settings.headHeight, settings.headHeight)?.[0].outline : undefined;
  const drive = outline ? threadDriveOutline(settings.drive, 1) : null;
  if (outline && drive) return { min: 0.3, max: Math.max(0.3, driveRoomInOutline(drive, outline) * 0.9) };
  return { min: 0.3, max: Math.max(0.3, (room * 0.9) / reach) };
}

/** How many times larger a drive's outline may grow before it touches the head's outline, along its corners and edges. */
function driveRoomInOutline(drive: ThreadDriveOutline, outline: ThreadOutline) {
  const points = threadDriveOutlinePoints(drive);
  const steps = 8;
  let room = Infinity;
  for (let index = 0; index + 1 < points.length; index += 1) {
    for (let step = 0; step < steps; step += 1) {
      const x = points[index][0] + ((points[index + 1][0] - points[index][0]) * step) / steps;
      const z = points[index][1] + ((points[index + 1][1] - points[index][1]) * step) / steps;
      room = Math.min(room, outlineRadius(outline, Math.atan2(z, x)) / Math.hypot(x, z));
    }
  }
  return room;
}

/**
 * The wall a drive of this size leaves in the head, in mm, across the layers' plane where it is thinnest. A countersunk
 * head is measured where the drive ends: it narrows towards the shank, which no drive reaches (threadDriveDepthLimits).
 */
export function threadDriveWall(settings: DrivenHead, size: number) {
  const drive = settings.role === "screw" ? threadDriveOutline(settings.drive, size) : null;
  if (!drive) return Number.POSITIVE_INFINITY;
  const outline: ThreadOutline = threadOutlineTiers(settings, settings.headHeight, settings.headHeight)?.[0].outline
    ?? (settings.head === "hex" ? { kind: "hex", acrossFlats: settings.headDiameter } : { kind: "round", radius: driveFaceRadius(settings) });
  return threadDriveOutlinePoints(drive).reduce((least, [x, z]) => Math.min(least, outlineDepth(outline, x, z)), Number.POSITIVE_INFINITY);
}

export function normalizeThreadDriveSize(value: number | undefined, settings: DrivenHead) {
  if (settings.role !== "screw" || settings.drive === "none") return 0;
  const limits = threadDriveSizeLimits(settings);
  return clamp(finite(value, defaultThreadDriveSize(settings)), limits.min, limits.max);
}

/** A bit or key to choose a drive's size by (#1052). `id` is what the list shows, the same in every language; `size` its nominal size in mm; `extra` room it needs beyond the others. */
export type ThreadDriveBit = { id: string; size: number; extra?: number; millimetres?: boolean };

/**
 * Room for a real bit in a printed recess, across the whole drive, in mm. A
 * fixed measure and not the printer's play: a steel bit is a bought part, not
 * a printed pin (printerPlay.ts), and the size chosen must be found again on
 * another computer.
 */
export const THREAD_DRIVE_BIT_ROOM = 0.2;

const millimetreKeys = [1.3, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 14, 17, 19, 22, 24, 27, 32, 36];
/** In 1/64 inch. */
const inchKeys: ReadonlyArray<[string, number]> = [
  ["1/16", 4], ["5/64", 5], ["3/32", 6], ["7/64", 7], ["1/8", 8], ["9/64", 9], ["5/32", 10], ["3/16", 12], ["7/32", 14], ["1/4", 16],
  ["5/16", 20], ["3/8", 24], ["7/16", 28], ["1/2", 32], ["9/16", 36], ["5/8", 40], ["3/4", 48], ["7/8", 56], ["1", 64],
];
/**
 * Outer diameter A by socket number, ISO 10664:2014 table 1. The star is drawn
 * with one lobe radius per size (TORX_LOBE_PER_SIZE); the lobes of T50 and T80
 * are fatter than that and would jam at their flanks, so these two get more.
 */
const TORX_SIZES: ReadonlyArray<[number, number, number?]> = [
  [5, 1.5], [6, 1.75], [7, 2.1], [8, 2.4], [9, 2.6], [10, 2.8], [15, 3.35], [20, 3.95], [25, 4.5], [27, 5.1], [30, 5.6], [40, 6.75],
  [45, 7.93], [50, 8.95, 0.1], [55, 11.35], [60, 13.45], [70, 15.7], [80, 17.75, 0.25], [90, 20.2], [100, 22.4],
];
/**
 * The bits and keys of each drive. A slot takes any blade, and a Phillips
 * number names the bit, not one span: ISO 7045 gives PH2 from 4.2 to 5.3 mm.
 * Neither has a list.
 */
export const THREAD_DRIVE_BITS: Readonly<Record<ThreadDrive, readonly ThreadDriveBit[]>> = {
  hex: [
    ...millimetreKeys.map((size) => ({ id: `${size} mm`, size, millimetres: true })),
    ...inchKeys.map(([label, parts]) => ({ id: `${label}"`, size: (parts * MILLIMETRES_PER_INCH) / 64 })),
  ],
  torx: TORX_SIZES.map(([number, size, extra]) => ({ id: `T${number}`, size, extra })),
  robertson: ["#00", "#0", "#1", "#2", "#3", "#4"].map((id, index) => ({ id, size: ROBERTSON_SIZES[index].square })),
  phillips: [],
  slot: [],
  none: [],
};

/** The drive size a bit or key asks for: its own size and room for it. */
export function threadDriveSizeForBit(bit: ThreadDriveBit) {
  return Math.round((bit.size + THREAD_DRIVE_BIT_ROOM + (bit.extra ?? 0)) * 1000) / 1000;
}

/**
 * The least wall a Torx bit from the list leaves between the points of its star and the outside of the head, in mm. A
 * 0.4 mm nozzle leaves a thinner one out, and the head splits when the screw is turned.
 */
export const TORX_BIT_WALL = 0.35;

function bitLeavesWall(settings: DrivenHead, size: number) {
  return settings.drive !== "torx" || threadDriveWall(settings, size) >= TORX_BIT_WALL - 1e-9;
}

/**
 * The bits and keys whose recess this head has room for; a larger one would be cut back to a size no bit has. A Torx bit
 * also leaves TORX_BIT_WALL.
 */
export function threadDriveBitsFor(settings: DrivenHead) {
  const { max } = threadDriveSizeLimits(settings);
  return THREAD_DRIVE_BITS[settings.drive].filter((bit) => threadDriveSizeForBit(bit) <= max && bitLeavesWall(settings, threadDriveSizeForBit(bit)));
}

/** The bit or key a drive was made for, or null for a size of its own. */
export function threadDriveBitOf(drive: ThreadDrive, driveSize: number) {
  return THREAD_DRIVE_BITS[drive].find((bit) => Math.abs(threadDriveSizeForBit(bit) - driveSize) < SIZE_MATCH_TOLERANCE) ?? null;
}

/**
 * The drive size a changed screw takes: a Torx bit this head has no wall for gives way to the next smaller one it has,
 * where it used to be cut back to a size no bit has. A size that is no bit's stays as asked for. So does a bit `before`
 * the change already had, saved with less wall than the list now asks for, unless the change leaves it still less: a
 * new pitch or colour is no reason to turn a screw from T10 into T8. Where no bit fits at all, the standard size.
 */
export function threadDriveSizeAfter(
  before: ThreadSettings | null,
  shape: Pick<ThreadShapeFields, "threadHeadDiameter" | "threadDrive" | "threadDriveSize" | "threadDriveDepth"> & GripFields,
  head: HeadSizeShape,
) {
  const size = shape.threadDriveSize;
  if (size === undefined) return undefined;
  const { headDiameter, drive, driveDepth } = threadDriveSettings(shape, head);
  if (drive !== "torx" || !threadDriveBitOf(drive, size)) return size;
  const { wingWidth, knobLobes, knobNotch } = threadGripSettings(shape, { ...head, headDiameter });
  const next: DrivenHead = { ...head, headDiameter, drive, driveDepth, wingWidth, knobLobes, knobNotch };
  const bits = threadDriveBitsFor(next);
  if (bits.some((bit) => Math.abs(threadDriveSizeForBit(bit) - size) < SIZE_MATCH_TOLERANCE)) return size;
  const had = before?.drive === drive && Math.abs(before.driveSize - size) < 1e-6;
  if (had && threadDriveWall(next, size) >= threadDriveWall(before, size) - 1e-9) return size;
  const smaller = bits.filter((bit) => threadDriveSizeForBit(bit) < size).pop();
  return smaller && threadDriveSizeForBit(smaller);
}

type DrivePoint = [number, number];

/**
 * The outline of a drive in the head face, as straight edges and arcs
 * (through `mid`), from the point on +x once round counter-clockwise back to
 * it. The display mesh samples the arcs, the exact body takes them as arcs.
 * Every drive is mirror-symmetric about x, so the turn from the body's z up
 * to y up, which mirrors, leaves it unchanged.
 */
export type ThreadDriveOutline = {
  start: DrivePoint;
  edges: Array<{ to: DrivePoint; mid?: DrivePoint }>;
};

const polar = (radius: number, angle: number): DrivePoint => [radius * Math.cos(angle), radius * Math.sin(angle)];

export function threadDriveOutline(drive: ThreadDrive, size: number): ThreadDriveOutline | null {
  if (drive === "hex") {
    const corner = size / Math.sqrt(3);
    // The last corner is the start itself, not a rounding off it.
    return { start: [corner, 0], edges: Array.from({ length: 6 }, (_, index) => ({ to: index === 5 ? [corner, 0] : polar(corner, ((index + 1) * Math.PI) / 3) })) };
  }
  if (drive === "slot") {
    const half = size / 2;
    const width = (size * SLOT_WIDTH_PER_SIZE) / 2;
    return { start: [half, 0], edges: [[half, width], [-half, width], [-half, -width], [half, -width], [half, 0]].map((to) => ({ to: to as DrivePoint })) };
  }
  if (drive === "robertson") {
    // A square, its sides along x and y; the taper of a real socket is left out, a straight one holds the bit as well.
    const half = size / 2;
    return { start: [half, 0], edges: [[half, half], [-half, half], [-half, -half], [half, -half], [half, 0]].map((to) => ({ to: to as DrivePoint })) };
  }
  if (drive === "phillips") {
    const reach = size / 2;
    const arm = (size * PHILLIPS_ARM_PER_SIZE) / 2;
    // Each arm: the two corners of its end, then the inner corner to the next arm.
    const quarter: DrivePoint[] = [[reach, -arm], [reach, arm], [arm, arm]];
    const turn = (point: DrivePoint, quarters: number): DrivePoint => {
      const angle = (quarters * Math.PI) / 2;
      return [point[0] * Math.cos(angle) - point[1] * Math.sin(angle), point[0] * Math.sin(angle) + point[1] * Math.cos(angle)];
    };
    const corners = [0, 1, 2, 3].flatMap((quarters) => quarter.map((point) => turn(point, quarters)));
    // Started halfway along the first arm's end, so the first corner comes last.
    return { start: [reach, 0], edges: [...corners.slice(1), corners[0], [reach, 0] as DrivePoint].map((to) => ({ to })) };
  }
  if (drive === "torx") {
    /*
     * Six lobes, each a circle of radius `lobe` touching the outer diameter,
     * joined by concave arcs that touch the inner diameter. The concave
     * radius is the one at which the two arcs meet tangentially:
     * |lobe centre - concave centre| = lobe + concave.
     */
    const outer = size / 2;
    const inner = (size * TORX_INNER_PER_SIZE) / 2;
    const lobe = size * TORX_LOBE_PER_SIZE;
    const lobeCentre = outer - lobe;
    const cos30 = Math.cos(Math.PI / 6);
    const concave = (lobeCentre * lobeCentre + inner * inner - 2 * lobeCentre * inner * cos30 - lobe * lobe) / (2 * lobe - 2 * inner + 2 * lobeCentre * cos30);
    const concaveCentre = inner + concave;
    const edges: ThreadDriveOutline["edges"] = [];
    // The direction from a centre to a point, taken within half a turn of `near`.
    const direction = (centre: DrivePoint, point: DrivePoint, near: number) => {
      const angle = Math.atan2(point[1] - centre[1], point[0] - centre[0]);
      return near + (wrapAngle(angle - near + Math.PI) - Math.PI);
    };
    for (let index = 0; index < 6; index += 1) {
      const lobeAngle = (index * Math.PI) / 3;
      const hollowAngle = lobeAngle + Math.PI / 6;
      const c1 = polar(lobeCentre, lobeAngle);
      const c2 = polar(concaveCentre, hollowAngle);
      const towards = (from: DrivePoint, to: DrivePoint, distance: number): DrivePoint => {
        const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
        return [from[0] + ((to[0] - from[0]) * distance) / length, from[1] + ((to[1] - from[1]) * distance) / length];
      };
      const leave = towards(c1, c2, lobe);
      const leaveAngle = direction(c1, leave, lobeAngle);
      // From the lobe tip on to where it meets the hollow, through the hollow's bottom to the next lobe.
      edges.push({ mid: [c1[0] + lobe * Math.cos((lobeAngle + leaveAngle) / 2), c1[1] + lobe * Math.sin((lobeAngle + leaveAngle) / 2)], to: leave });
      const mirrored = (point: DrivePoint): DrivePoint => {
        const cos = Math.cos(2 * hollowAngle);
        const sin = Math.sin(2 * hollowAngle);
        return [point[0] * cos + point[1] * sin, point[0] * sin - point[1] * cos];
      };
      const arrive = mirrored(leave);
      edges.push({ mid: polar(inner, hollowAngle), to: arrive });
      const tipAngle = lobeAngle + Math.PI / 3;
      const nextCentre = polar(lobeCentre, tipAngle);
      const arriveAngle = direction(nextCentre, arrive, tipAngle);
      edges.push({ mid: [nextCentre[0] + lobe * Math.cos((arriveAngle + tipAngle) / 2), nextCentre[1] + lobe * Math.sin((arriveAngle + tipAngle) / 2)], to: index === 5 ? [outer, 0] : polar(outer, tipAngle) });
    }
    return { start: [outer, 0], edges };
  }
  return null;
}

/** The outline as points, the arcs sampled, from the start round to it again: what the display mesh draws. */
export function threadDriveOutlinePoints(outline: ThreadDriveOutline, arcSteps = 6): DrivePoint[] {
  const points: DrivePoint[] = [outline.start];
  let from = outline.start;
  for (const edge of outline.edges) {
    if (edge.mid) {
      const circle = circleThrough(from, edge.mid, edge.to);
      const a0 = Math.atan2(from[1] - circle.y, from[0] - circle.x);
      const am = Math.atan2(edge.mid[1] - circle.y, edge.mid[0] - circle.x);
      let a1 = Math.atan2(edge.to[1] - circle.y, edge.to[0] - circle.x);
      // Go round the side the middle point is on.
      const between = (a: number, lo: number, hi: number) => wrapAngle(a - lo) <= wrapAngle(hi - lo);
      const ccw = between(am, a0, a1);
      if (ccw) { while (a1 <= a0) a1 += 2 * Math.PI; } else { while (a1 >= a0) a1 -= 2 * Math.PI; }
      for (let step = 1; step < arcSteps; step += 1) {
        const angle = a0 + ((a1 - a0) * step) / arcSteps;
        points.push([circle.x + circle.r * Math.cos(angle), circle.y + circle.r * Math.sin(angle)]);
      }
    }
    points.push(edge.to);
    from = edge.to;
  }
  return points;
}

function wrapAngle(angle: number) {
  const turn = 2 * Math.PI;
  return ((angle % turn) + turn) % turn;
}

function circleThrough(a: DrivePoint, b: DrivePoint, c: DrivePoint) {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  const a2 = a[0] * a[0] + a[1] * a[1];
  const b2 = b[0] * b[0] + b[1] * b[1];
  const c2 = c[0] * c[0] + c[1] * c[1];
  const x = (a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d;
  const y = (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d;
  return { x, y, r: Math.hypot(a[0] - x, a[1] - y) };
}

type HeadChamferShape = Pick<ThreadSettings, "role" | "head" | "diameter" | "pitch" | "headHeight" | "profile">
  & { clearance?: number; chamfer?: number; chamferLow?: number; headDiameter?: number; drive?: ThreadDrive; driveSize?: number; collarHeight?: number; collarDiameter?: number; quality?: number };

/**
 * Der Kopf steht auf seinem freien Ende. `inscribed` ist der kleinste Radius
 * seines Querschnitts - beim Sechskant die Schluesselflaeche -, `circumscribed`
 * der groesste. Beide Masse brauchen die Fase und ihre Grenze.
 */
function headRingRadii(settings: Pick<ThreadSettings, "role" | "head" | "diameter" | "pitch"> & { headDiameter?: number }) {
  const spec = threadSizeSpec(settings.diameter, settings.pitch);
  // Eine Mutter ist immer sechskantig - ihre Kopfform steht auf gar nichts.
  if (settings.role === "nut") return { inscribed: spec.acrossFlats / 2, circumscribed: spec.acrossFlats / Math.sqrt(3) };
  if (settings.head === "hex") {
    const acrossFlats = settings.headDiameter ?? spec.acrossFlats;
    return { inscribed: acrossFlats / 2, circumscribed: acrossFlats / Math.sqrt(3) };
  }
  const diameter = settings.headDiameter ?? spec.headDiameter;
  return { inscribed: diameter / 2, circumscribed: diameter / 2 };
}

/**
 * Die Hoehe, in der die beiden Fasenkegel Platz finden muessen. Beim
 * Schraubenkopf ist das seine eigene Hoehe, bei der Mutter die ganze - sie
 * *ist* ihr Kopf. Genommen wird das Normmass, nicht die eingestellte Hoehe:
 * `threadSettings` kennt die Hoehe des Koerpers nicht, und ein Regler, dessen
 * Hoechstwert die Pruefung danach doch wieder einfaengt, springt zurueck.
 */
function chamferRimHeight(settings: HeadChamferShape) {
  if (settings.role === "nut") return threadSizeSpec(settings.diameter, settings.pitch).nutHeight;
  return settings.headHeight;
}

/**
 * Die Fase am Schraubenkopf ist ein Kegel um die Achse: er beginnt an der
 * Kopfflaeche als Kreis und trifft die Flanke erst weiter innen. Beim
 * Sechskant faellt dieser Schnitt an den Ecken tiefer aus als an den
 * Schluesselflaechen - genau so sieht eine gedrehte Kopffase aus.
 *
 * **Gebrochen werden beide Kopfkanten**, die freie Flaeche und der Uebergang
 * zum Schaft. Nur die untere zu brechen hatte einen offensichtlichen Haken:
 * der Koerper steht auf seinem Kopf, also sieht man von der Fase nichts, und
 * ein Regler, der nichts sichtbar tut, gilt zu Recht als kaputt.
 *
 * Der Senkkopf bekommt keine: sein Kegel ist die Fase.
 */
/**
 * How near a drive's corner may come to the free face's ring of columns when the head is chamfered: only a hair, above
 * the rounding of the stored corners, so a head that was whole keeps its chamfer.
 */
const HEAD_FACE_KEEP = 0.002;

export function threadHeadChamferLimits(settings: HeadChamferShape) {
  // The outline shapes (#1131) keep sharp rims: a cone round the axis would cut a square's corners or a knob's lobes unevenly.
  const gilt = (settings.role === "nut" || (settings.role === "screw" && settings.head !== "countersunk")) && !outlineShaped(settings);
  if (!gilt) return { min: 0, max: 0 };
  const { inscribed, circumscribed } = headRingRadii(settings);
  // Was stehen bleiben muss: das Loch in der Mitte - beim Kopf der
  // Antrieb und der Kragen um den Schaft, bei der Mutter ihre
  // Bohrung samt Ansenkung - und ein Rest Flanke zwischen den beiden Kegeln.
  const drive = settings.drive ?? defaultThreadDrive(settings.head);
  const driveCorner = threadDriveRadius(drive, settings.driveSize ?? threadSizeSpec(settings.diameter, settings.pitch).socket);
  const innen = settings.role === "nut"
    ? Math.max(
      settings.diameter / 2 + Math.max(normalizeThreadChamfer(settings.chamfer, settings), normalizeThreadChamfer(settings.chamferLow ?? settings.chamfer, settings)),
      (settings.collarHeight ?? 0) > 0 ? (settings.collarDiameter ?? 0) / 2 : 0,
    )
    : Math.max(driveCorner, settings.diameter / 2, (settings.collarHeight ?? 0) > 0 ? (settings.collarDiameter ?? 0) / 2 : 0);
  // A nut's bore is wider by its play. The 0.2 mm kept from the mouth cover a play up to 0.4 mm, as they always did;
  // above that the face between the two chamfers turned over, so the rest then grows with the play.
  const play = settings.role === "nut" ? settings.clearance ?? 0 : 0;
  const roomToBore = Math.max(0, inscribed - innen - Math.max(0.2, Math.min(play - 0.2, play / 2 + 0.05)));
  const roomToHeight = Math.max(0, chamferRimHeight(settings) * 0.35 - (circumscribed - inscribed));
  // The free face round the drive is a ring of `quality` columns, not a circle: between two columns it comes in to
  // cos(pi / columns) of its radius. With few columns a drive's corner that lies there came out through it, and the face
  // folded over (Antigravity, 04.12.2026, measured: 8 of 180 heads at 12 columns, none at 18 or more). The chamfer stops
  // where a corner would come within a hair of the ring; elsewhere the limit is what it was.
  let roomToColumns = Number.POSITIVE_INFINITY;
  const outline = settings.role === "screw" && settings.quality ? threadDriveOutline(drive, settings.driveSize ?? threadSizeSpec(settings.diameter, settings.pitch).socket) : null;
  if (outline) {
    const columns = normalizeThreadQuality(settings.quality);
    const step = (2 * Math.PI) / columns;
    const inward = Math.cos(Math.PI / columns);
    let need = 0;
    for (const [x, z] of threadDriveOutlinePoints(outline)) {
      const along = ((Math.atan2(z, x) % step) + step) % step;
      need = Math.max(need, (Math.hypot(x, z) * Math.cos(along - step / 2) + HEAD_FACE_KEEP) / inward);
    }
    roomToColumns = Math.max(0, inscribed - need);
  }
  return { min: 0, max: Math.max(0, Math.min(inscribed * 0.4, roomToBore, roomToHeight, roomToColumns)) };
}

export function normalizeThreadHeadChamfer(value: number | undefined, settings: HeadChamferShape) {
  const limits = threadHeadChamferLimits(settings);
  // Ohne Angabe bleibt der Kopf scharfkantig - ein gespeichertes Projekt darf
  // sich beim Oeffnen nicht von selbst veraendern.
  return clamp(finite(value, 0), limits.min, limits.max);
}

/** Die Hoehe, mit der ein frisch gewaehlter Gewindetyp auf die Ebene kommt. */
export function threadNaturalHeight(settings: Pick<ThreadSettings, "role" | "head" | "diameter" | "pitch" | "headHeight"> & { collarHeight?: number }) {
  if (settings.role === "nut") return threadSizeSpec(settings.diameter, settings.pitch).nutHeight + (settings.collarHeight ?? 0);
  if (settings.role === "screw") return settings.headHeight + (settings.collarHeight ?? 0) + settings.diameter * 4;
  if (settings.role === "bore") return settings.diameter * 3;
  return settings.diameter * 5;
}

/**
 * Der Platz, den der Koerper von oben einnimmt. Ein Sechskant ist nie
 * quadratisch: ueber die Ecken misst er mehr als ueber die Schluesselflaechen,
 * und genau das muss der Auswahlrahmen zeigen.
 */
export function threadNaturalFootprint(settings: ThreadSettings) {
  const spec = threadSizeSpec(settings.diameter, settings.pitch);
  const allowance = radialAllowance(settings);
  const tiers = threadOutlineTiers(settings, spec.nutHeight, settings.headHeight);
  if (tiers) return tiersFootprint(tiers);
  if (settings.role === "nut") {
    return { width: spec.acrossFlats / Math.cos(Math.PI / 6), depth: spec.acrossFlats };
  }
  if (settings.role === "screw") {
    if (settings.head === "hex") {
      return { width: settings.headDiameter / Math.cos(Math.PI / 6), depth: settings.headDiameter };
    }
    const diameter = Math.max(settings.diameter, threadHeadDiameter(settings));
    return { width: diameter, depth: diameter };
  }
  // Beim Gewindeloch weitet die Fase das Schneidwerkzeug am Mund auf; der
  // Rahmen muss diese Ansenkung mitzaehlen, sonst steht er im Koerper. The wider of the two mouths counts.
  const flare = settings.role === "bore" ? Math.max(settings.chamfer, settings.chamferLow) * 2 : 0;
  const diameter = settings.diameter + allowance * 2 + flare;
  return { width: diameter, depth: diameter };
}

/**
 * Until round 15 a tapped hole's frame counted its top chamfer only. A hole stored with a wider bottom chamfer still has
 * that narrower frame: taken as a pull at its handles it would shrink the thread, so it counts as the natural frame and
 * is written anew at the next change.
 */
function storedFootprintFactors(shape: { width?: number; depth?: number }, settings: ThreadSettings, natural: { width: number; depth: number }) {
  const factor = (value: number | undefined, measure: number) => Number.isFinite(value) && (value as number) > 0 ? (value as number) / measure : 1;
  if (settings.role === "bore" && settings.chamferLow > settings.chamfer) {
    const former = natural.width - (settings.chamferLow - settings.chamfer) * 2;
    const stored = (value: number | undefined) => value === undefined || Math.abs(value - former) < 1e-6;
    if (stored(shape.width) && stored(shape.depth)) return { width: 1, depth: 1 };
  }
  return { width: factor(shape.width, natural.width), depth: factor(shape.depth, natural.depth) };
}

/**
 * Jedes Profil ist eine Punktfolge ueber eine Steigung: `u` in [0,1) ist die
 * axiale Lage, `level` 1 = Aussendurchmesser (Kuppe), 0 = Kerndurchmesser
 * (Grund). Zwischen den Punkten wird linear interpoliert, nach dem letzten
 * Punkt zurueck auf den ersten bei u=1 - das gilt fuer alle Profile,
 * weil jedes bei u=0 an der Kuppe beginnt.
 */
type ThreadProfilePoint = { u: number; level: number };
type ThreadProfileSpecification = {
  /** Gewindetiefe (Aussen- minus Kernradius) als Bruchteil der Steigung. */
  depthPerPitch: number;
  points: readonly ThreadProfilePoint[];
};

/** Wie fein das Profil dort abgetastet wird, wo der Fasenkegel es beschneidet. */
const CHAMFER_SUBDIVISIONS = 4;

// Ein metrisches Spitzgewinde ist ein gleichseitiges Dreieck mit der Steigung
// als Grundlinie, oben um H/8 und unten um H/4 gekappt. Ueber eine Steigung
// verteilt sich das auf Kuppenbreite P/8, Flanke 5P/16, Grundbreite P/4,
// Flanke 5P/16 - zusammen genau P. Tiefe: 5/8 der Dreieckshoehe H = P mal
// Wurzel(3)/2.
const V_PROFILE: ThreadProfileSpecification = {
  depthPerPitch: (5 / 8) * (Math.sqrt(3) / 2),
  points: [
    { u: 0, level: 1 },
    { u: 1 / 8, level: 1 },
    { u: 7 / 16, level: 0 },
    { u: 11 / 16, level: 0 },
  ],
};

// Trapezgewinde, an DIN 103 angenaehert: 30 Grad Flankenwinkel statt 60, dafuer
// eine ebene Kuppe und ein ebener Grund statt einer Spitze - genau das macht
// die Flanke fuer den 3D-Druck brauchbar, wie im Forum angemerkt. Tiefe knapp
// unter der halben Steigung, wie beim echten Trapezgewinde.
const TRAPEZOIDAL_PROFILE: ThreadProfileSpecification = {
  depthPerPitch: 0.4815,
  points: [
    { u: 0, level: 1 },
    { u: 0.366, level: 1 },
    { u: 0.5, level: 0 },
    { u: 0.866, level: 0 },
  ],
};

// Rundgewinde, an DIN 405 angenaehert: keine Flanke und keine Kante mehr,
// sondern eine Kosinuskurve ueber die ganze Steigung - an zwoelf Punkten
// abgetastet, genau wie ein Vieleck anderswo im Code einen Kreis annaehert.
// Die Tiefe bleibt bewusst flacher als bei den beiden anderen Profilen, weil
// die Rundung selbst schon Platz braucht.
const ROUND_PROFILE_SEGMENTS = 12;
const ROUND_PROFILE: ThreadProfileSpecification = {
  depthPerPitch: 0.3,
  points: Array.from({ length: ROUND_PROFILE_SEGMENTS }, (_, index) => {
    const u = index / ROUND_PROFILE_SEGMENTS;
    return { u, level: (1 + Math.cos(2 * Math.PI * u)) / 2 };
  }),
};

/*
 * Whitworth-Profil nach ISO 228-1 (und BS 84): 55 Grad Flankenwinkel, das
 * scharfe Dreieck hat die Hoehe H = P / (2 tan 27,5 Grad) = 0,960491 P. Oben
 * und unten ist je ein Sechstel davon abgenommen, also bleibt die Tiefe
 * h = 2/3 H = 0,640327 P. Kuppe und Grund sind mit demselben Radius gerundet,
 * der tangential in die Flanken laeuft; aus der Kappung H/6 folgt
 * r = (H/6) / (1/sin 27,5 Grad - 1) = 0,137329 P. Die Zahlen werden hier aus
 * dem Winkel gerechnet, ein Test haelt sie gegen die Werte der Norm.
 *
 * Jeder der beiden Boegen (je 125 Grad) wird mit acht Sehnen abgetastet. Die
 * groesste Abweichung vom Bogen ist r (1 - cos 7,8125 Grad) = 0,0013 P, bei
 * G1 (P = 2,309 mm) also 0,003 mm. Bei vier Sehnen waere die Abweichung noch
 * klein genug, aber zwei Sehnen stiessen unter 31 Grad aneinander, ueber der
 * Knickgrenze der Normalen (20 Grad): Kuppe und Grund saehen kantig aus statt
 * rund. Acht Sehnen stossen unter 15,6 Grad aneinander.
 */
const WHITWORTH_HALF_ANGLE = (27.5 * Math.PI) / 180;
const WHITWORTH_HEIGHT_PER_PITCH = 1 / (2 * Math.tan(WHITWORTH_HALF_ANGLE));
const WHITWORTH_DEPTH_PER_PITCH = (2 / 3) * WHITWORTH_HEIGHT_PER_PITCH;
const WHITWORTH_RADIUS_PER_PITCH = (WHITWORTH_HEIGHT_PER_PITCH / 6) / (1 / Math.sin(WHITWORTH_HALF_ANGLE) - 1);
const WHITWORTH_ARC_SEGMENTS = 8;

function whitworthProfile(): ThreadProfileSpecification {
  const depth = WHITWORTH_DEPTH_PER_PITCH;
  const radius = WHITWORTH_RADIUS_PER_PITCH;
  // Der Bogen endet dort, wo seine Tangente die Flanke ist: 90 - 27,5 Grad von der Mitte.
  const arcEnd = Math.PI / 2 - WHITWORTH_HALF_ANGLE;
  const step = (2 * arcEnd) / WHITWORTH_ARC_SEGMENTS;
  const half = WHITWORTH_ARC_SEGMENTS / 2;
  // Kuppe um u = 0 (und u = 1), Grund um u = 1/2; level = Hoehe / Tiefe.
  const crest = (angle: number) => ({ u: radius * Math.sin(angle), level: (depth - radius + radius * Math.cos(angle)) / depth });
  const root = (angle: number) => ({ u: 0.5 + radius * Math.sin(angle), level: (radius - radius * Math.cos(angle)) / depth });
  const points: ThreadProfilePoint[] = [];
  for (let index = 0; index <= half; index += 1) points.push(crest(index * step));
  for (let index = -half; index <= half; index += 1) points.push(root(index * step));
  for (let index = -half; index < 0; index += 1) {
    const point = crest(index * step);
    points.push({ u: 1 + point.u, level: point.level });
  }
  return { depthPerPitch: depth, points };
}

const WHITWORTH_PROFILE = whitworthProfile();

function threadProfileSpec(profile: ThreadProfile): ThreadProfileSpecification {
  if (profile === "trapezoidal") return TRAPEZOIDAL_PROFILE;
  if (profile === "round") return ROUND_PROFILE;
  if (profile === "whitworth") return WHITWORTH_PROFILE;
  return V_PROFILE;
}

function profileLevelAt(points: readonly ThreadProfilePoint[], u: number) {
  const phase = wrapUnit(u);
  for (let index = 0; index < points.length; index += 1) {
    const start = points[index];
    const end = index + 1 < points.length ? points[index + 1] : { u: 1, level: points[0].level };
    if (phase <= end.u) {
      const span = end.u - start.u;
      return span > 0 ? start.level + (end.level - start.level) * ((phase - start.u) / span) : end.level;
    }
  }
  return points[0].level;
}

/**
 * The profile with every tooth of the solid `widthUnits` wider along the axis (#256): at each
 * place the level of the highest point within half that width to either side. Crests grow into
 * flat tops, flanks move out, and a root narrower than the width fills up. Used for the body a
 * nut or tapped hole is cut with: a wider cutter leaves a thinner tooth in the part.
 *
 * The result is exact at its corners (where a flank or crest of the old profile begins or
 * ends, moved by half the width either way) and refined where two moved flanks meet.
 */
export function widenThreadProfile(points: readonly ThreadProfilePoint[], widthUnits: number): ThreadProfilePoint[] {
  const half = widthUnits / 2;
  if (!(half > 0)) return points.map((point) => ({ ...point }));
  const level = (u: number) => {
    let best = Math.max(profileLevelAt(points, u - half), profileLevelAt(points, u + half));
    for (const point of points) {
      for (const turn of [-1, 0, 1]) {
        if (Math.abs(point.u + turn - u) <= half) best = Math.max(best, point.level);
      }
    }
    return best;
  };
  const known: number[] = [0];
  for (const point of points) {
    for (const shift of [0, -half, half]) known.push(wrapUnit(point.u + shift));
  }
  const breaks = known.sort((a, b) => a - b).filter((u, index, all) => index === 0 || u - all[index - 1] > 1e-9);
  const result: ThreadProfilePoint[] = [];
  const refine = (from: ThreadProfilePoint, toU: number, toLevel: number, depth: number) => {
    const middle = (from.u + toU) / 2;
    const expected = (from.level + toLevel) / 2;
    const actual = level(middle);
    if (depth < 8 && Math.abs(actual - expected) > 1e-4 && toU - from.u > 1e-6) {
      const point = { u: middle, level: actual };
      refine(from, middle, actual, depth + 1);
      result.push(point);
      refine(point, toU, toLevel, depth + 1);
    }
  };
  breaks.forEach((u, index) => {
    const point = { u, level: level(u) };
    result.push(point);
    const next = index + 1 < breaks.length ? { u: breaks[index + 1], level: level(breaks[index + 1]) } : { u: 1, level: level(0) };
    refine(point, next.u, next.level, 0);
  });
  // Drop corners that lie on the line between their neighbours; the first point stays, a profile starts at u = 0.
  return result.filter((point, index, all) => {
    if (index === 0) return true;
    const before = all[(index + all.length - 1) % all.length];
    const after = all[(index + 1) % all.length];
    const beforeU = index === 0 ? before.u - 1 : before.u;
    const afterU = index === all.length - 1 ? after.u + 1 : after.u;
    if (afterU - beforeU <= 0) return true;
    const along = before.level + (after.level - before.level) * ((point.u - beforeU) / (afterU - beforeU));
    return Math.abs(along - point.level) > 1e-6;
  });
}

/** Tiefe und Punktfolge eines Profils, fuer Tests und Auskunft. */
export function threadProfileShape(profile: ThreadProfile): Readonly<ThreadProfileSpecification> {
  return threadProfileSpec(profile);
}

/**
 * Real radial depth of a thread's teeth from its active profile, in mm: custom/bottle/NPT profiles keep
 * their normalized `depth`; standard profiles scale their profile's `depthPerPitch` by `pitch`.
 */
export function threadProfileDepth(settings: Pick<ThreadSettings, "profile" | "pitch" | "depth">): number {
  if (settings.profile === "custom") return settings.depth;
  return settings.pitch * threadProfileSpec(settings.profile).depthPerPitch;
}

/** Share of radial thread depth eaten by play from which the hint warns (covers play >= depth and M2 at preset 0.4). */
export const THREAD_PLAY_WARN_SHARE = 0.85;

/**
 * Effective radial overlap left between mating threads, in mm, and whether radial play uses up the thread.
 * Inform-only: never clamps or alters any value.
 */
export function threadPlayOverlap(depthMm: number, radialPlayMm: number): { depth: number; radialPlay: number; overlap: number; low: boolean } {
  const depth = Math.max(0, depthMm);
  const radialPlay = Math.max(0, radialPlayMm);
  const overlap = Math.max(0, depth - radialPlay);
  const low = depth > 0 && radialPlay > 0 && radialPlay >= depth * THREAD_PLAY_WARN_SHARE - 1e-9;
  return { depth, radialPlay, overlap, low };
}

/** Effective radial overlap for a normalized thread shape's active play field (clearance for nut/bore, boltClearance for screw/rod). */
export function threadSettingsPlayOverlap(
  settings: Pick<ThreadSettings, "role" | "profile" | "pitch" | "depth" | "clearance" | "boltClearance"> & Partial<Pick<ThreadSettings, "diameter">>,
) {
  const radialPlay = (settings.role === "nut" || settings.role === "bore" ? settings.clearance : settings.boltClearance) / 2;
  return threadPlayOverlap(threadProfileDepth(settings), radialPlay);
}

type ThreadPlayWorkspace = Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy"> & {
  inchFormat?: WorkplaneWorkspaceSettings["inchFormat"];
};

function formatThreadOverlap(valueMm: number, workspace: ThreadPlayWorkspace, language?: Language): string {
  const accuracy = Math.max(workspace.accuracy, 2) as MeasurementAccuracy;
  const ws = { ...workspace, accuracy };
  if (!language) return formatLengthWithUnit(valueMm, ws);
  const unit = lengthDisplayUnit(ws);
  const shown = valueMm / unit.millimetersPerUnit;
  if (unit.label === "in" && showsInchFractions(ws)) {
    const fraction = formatFractionalInches(shown);
    if (fraction !== "0" || Math.abs(shown) < 0.5e-6) return `${fraction} ${unit.label}`;
  }
  let decimals = Math.max(unit.label === "mm" ? 1 : 2, ws.accuracy);
  if (Math.abs(shown) >= 0.5e-6) {
    while (decimals < 6 && Math.abs(shown) < 0.5 * 10 ** -decimals) decimals += 1;
  }
  const rounded = Number(shown.toFixed(decimals));
  return `${(Object.is(rounded, -0) ? 0 : rounded).toLocaleString(numberLocale(language), { maximumFractionDigits: 6 })} ${unit.label}`;
}

/** Translated hint when radial play uses up a thread's depth, stating effective overlap in the workspace's unit; undefined otherwise. */
export function formatThreadPlayWarning(depthMm: number, radialPlayMm: number, workspace: ThreadPlayWorkspace, language?: Language): string | undefined {
  const check = threadPlayOverlap(depthMm, radialPlayMm);
  if (!check.low) return undefined;
  const overlap = formatThreadOverlap(check.overlap, workspace, language);
  return language ? translate(language, "thread.playUsesUpThread", { overlap }) : t("thread.playUsesUpThread", { overlap });
}

function isInternalThreadRole(role: ThreadRole): boolean {
  return role === "nut" || role === "bore";
}

function threadsCanMate(a: ThreadSettings, b: ThreadSettings): boolean {
  if (isInternalThreadRole(a.role) === isInternalThreadRole(b.role)) return false;
  if (Math.abs(a.diameter - b.diameter) > 1e-4 || Math.abs(a.pitch - b.pitch) > 1e-4) return false;
  if (a.profile !== b.profile || a.hand !== b.hand || a.taper !== b.taper || a.starts !== b.starts) return false;
  if (a.profile === "custom" && Math.abs(a.depth - b.depth) > 1e-4) return false;
  return true;
}

type ThreadCandidateShape = ThreadShapeFields & { id?: string; kind?: string };

/**
 * Translated hint for a thread shape when its active play (plus any mating opposite-role thread's play
 * in `others`, when provided — a screw's bolt clearance and a nut's clearance add up) uses up its real
 * profile depth; undefined otherwise.
 */
export function threadShapePlayWarning(
  shape: ThreadCandidateShape,
  workspace: ThreadPlayWorkspace,
  others?: readonly ThreadCandidateShape[],
  language?: Language,
): string | undefined {
  const settings = threadSettings(shape);
  const depth = threadProfileDepth(settings);
  const ownRadial = (isInternalThreadRole(settings.role) ? settings.clearance : settings.boltClearance) / 2;
  let partnerRadial = 0;
  if (others?.length && ownRadial > 0) {
    for (const other of others) {
      if (other === shape || (shape.id && other.id === shape.id)) continue;
      if (other.kind && other.kind !== "thread") continue;
      const otherSettings = threadSettings(other);
      if (!threadsCanMate(settings, otherSettings)) continue;
      const radial = (isInternalThreadRole(otherSettings.role) ? otherSettings.clearance : otherSettings.boltClearance) / 2;
      if (radial > partnerRadial) partnerRadial = radial;
    }
  }
  return formatThreadPlayWarning(depth, ownRadial + partnerRadial, workspace, language);
}

/**
 * Translated hint for a selected pair of mating threads (one screw/rod and one nut/bore with matching
 * thread geometry) when their combined radial play (`boltClearance / 2 + clearance / 2`) uses up the depth.
 */
export function threadPairPlayWarning(
  shapes: readonly ThreadCandidateShape[],
  workspace: ThreadPlayWorkspace,
): string | undefined {
  if (shapes.length !== 2 || shapes[0].kind !== "thread" || shapes[1].kind !== "thread") return undefined;
  const a = threadSettings(shapes[0]);
  const b = threadSettings(shapes[1]);
  if (!threadsCanMate(a, b)) return undefined;
  const radialA = (isInternalThreadRole(a.role) ? a.clearance : a.boltClearance) / 2;
  const radialB = (isInternalThreadRole(b.role) ? b.clearance : b.boltClearance) / 2;
  return formatThreadPlayWarning(threadProfileDepth(a), radialA + radialB, workspace);
}

/** Die Kennzahlen des Whitworth-Profils, in Steigungen. */
export const WHITWORTH_PROFILE_CONSTANTS = {
  flankAngleDegrees: 55,
  heightPerPitch: WHITWORTH_HEIGHT_PER_PITCH,
  depthPerPitch: WHITWORTH_DEPTH_PER_PITCH,
  radiusPerPitch: WHITWORTH_RADIUS_PER_PITCH,
} as const;

function wrapUnit(value: number) {
  return ((value % 1) + 1) % 1;
}

function profileRadius(u: number, major: number, minor: number, points: readonly ThreadProfilePoint[]) {
  const phase = wrapUnit(u);
  for (let index = 0; index < points.length; index += 1) {
    const start = points[index];
    const end = index + 1 < points.length ? points[index + 1] : { u: 1, level: points[0].level };
    if (phase <= end.u) {
      const span = end.u - start.u;
      const fraction = span > 0 ? (phase - start.u) / span : 0;
      const level = start.level + (end.level - start.level) * fraction;
      return minor + (major - minor) * level;
    }
  }
  return major;
}

/** Der Radius eines Sechskants unter dem Winkel, Ecken auf Vielfachen von 60 Grad. */
function hexRadius(angle: number, acrossFlats: number) {
  const apothem = acrossFlats / 2;
  const sector = Math.PI / 3;
  return apothem / Math.cos(wrapUnit(angle / sector) * sector - sector / 2);
}

export type Builder = { positions: number[]; indices: number[] };

function pushVertex(builder: Builder, angle: number, radius: number, y: number) {
  const index = builder.positions.length / 3;
  builder.positions.push(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
  return index;
}

function pushCenter(builder: Builder, y: number) {
  const index = builder.positions.length / 3;
  builder.positions.push(0, y, 0);
  return index;
}

/** Entartete Dreiecke entstehen dort, wo das Gewinde an den Deckel stoesst; sie fliegen hier raus. */
function triangle(builder: Builder, a: number, b: number, c: number) {
  if (a === b || b === c || a === c) return;
  builder.indices.push(a, b, c);
}

function quad(builder: Builder, a: number, b: number, c: number, d: number) {
  triangle(builder, a, b, c);
  triangle(builder, a, c, d);
}

export function ring(builder: Builder, angles: readonly number[], radiusAt: (angle: number, index: number) => number, y: number) {
  return angles.map((angle, index) => pushVertex(builder, angle, radiusAt(angle, index), y));
}

/** Mantelflaeche zwischen zwei Ringen; `inward` dreht die Sichtseite nach innen. */
export function wall(builder: Builder, lower: readonly number[], upper: readonly number[], inward = false) {
  for (let index = 0; index < lower.length - 1; index += 1) {
    if (inward) quad(builder, lower[index], lower[index + 1], upper[index + 1], upper[index]);
    else quad(builder, lower[index], upper[index], upper[index + 1], lower[index + 1]);
  }
}

function capFan(builder: Builder, edge: readonly number[], y: number, up: boolean) {
  const center = pushCenter(builder, y);
  for (let index = 0; index < edge.length - 1; index += 1) {
    if (up) triangle(builder, center, edge[index + 1], edge[index]);
    else triangle(builder, center, edge[index], edge[index + 1]);
  }
}

export function capRing(builder: Builder, inner: readonly number[], outer: readonly number[], up: boolean) {
  for (let index = 0; index < inner.length - 1; index += 1) {
    if (up) {
      triangle(builder, inner[index], outer[index + 1], outer[index]);
      triangle(builder, inner[index], inner[index + 1], outer[index + 1]);
    } else {
      triangle(builder, inner[index], outer[index], outer[index + 1]);
      triangle(builder, inner[index], outer[index + 1], inner[index + 1]);
    }
  }
}

/**
 * The flat face between an inner and an outer ring that do not share their
 * columns, facing down like `capRing(..., false)` (or up with `up`): both rings
 * run once round by angle, and each step takes the ring whose next point comes first.
 */
function zipRings(builder: Builder, inner: readonly number[], innerAngles: readonly number[], outer: readonly number[], outerAngles: readonly number[], up = false) {
  let i = 0;
  let o = 0;
  while (i < inner.length - 1 || o < outer.length - 1) {
    const takeOuter = i >= inner.length - 1 || (o < outer.length - 1 && outerAngles[o + 1] <= innerAngles[i + 1]);
    if (takeOuter) {
      if (up) triangle(builder, inner[i], outer[o + 1], outer[o]);
      else triangle(builder, inner[i], outer[o], outer[o + 1]);
      o += 1;
    } else {
      if (up) triangle(builder, inner[i], inner[i + 1], outer[o]);
      else triangle(builder, inner[i], outer[o], inner[i + 1]);
      i += 1;
    }
  }
}

/** Whether a triangle of a flat ring face drawn from index `start` on turns opposite to `up` as the mesh stores it. */
function faceTurnsOver(builder: Builder, start: number, up = false) {
  const x = (index: number) => Math.fround(builder.positions[index * 3]);
  const z = (index: number) => Math.fround(builder.positions[index * 3 + 2]);
  for (let at = start; at < builder.indices.length; at += 3) {
    const [a, b, c] = [builder.indices[at], builder.indices[at + 1], builder.indices[at + 2]];
    // The y of (b - a) x (c - a): negative faces down, positive faces up.
    const cross = (z(b) - z(a)) * (x(c) - x(a)) - (x(b) - x(a)) * (z(c) - z(a));
    if (up ? cross < 0 : cross > 0) return true;
  }
  return false;
}

/** The flat face between an outer ring and an inner ring, filled as an outline with a hole; both rings close on a copy of their first point. */
function fillFaceBetweenRings(builder: Builder, outer: readonly number[], inner: readonly number[], up = false) {
  const ids = [...outer.slice(0, -1), ...inner.slice(0, -1)];
  const point = (index: number) => new THREE.Vector2(Math.fround(builder.positions[index * 3]), Math.fround(builder.positions[index * 3 + 2]));
  const flat = ids.map(point);
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat.slice(0, outer.length - 1), [flat.slice(outer.length - 1)])) {
    const facingUp = (flat[b].y - flat[a].y) * (flat[c].x - flat[a].x) - (flat[b].x - flat[a].x) * (flat[c].y - flat[a].y) > 0;
    if (facingUp === up) triangle(builder, ids[a], ids[b], ids[c]);
    else triangle(builder, ids[a], ids[c], ids[b]);
  }
}

/** Zips two rings by angle, falling back to polygon triangulation only when a concave outline (wing, star knob) would fold a triangle over. */
function zipOrFillRings(builder: Builder, inner: readonly number[], innerAngles: readonly number[], outer: readonly number[], outerAngles: readonly number[], up = false) {
  const faceStart = builder.indices.length;
  zipRings(builder, inner, innerAngles, outer, outerAngles, up);
  if (!faceTurnsOver(builder, faceStart, up)) return;
  const zipped = builder.indices.splice(faceStart);
  fillFaceBetweenRings(builder, outer, inner, up);
  // Only where the inner ring lies wholly within the outer one does the fill cover the face once; with rings that cross
  // it leaves gaps and overlaps (it drops whole triangles), and the zip stays as it was.
  if (!coversRingFaceOnce(builder, faceStart, outer, inner)) {
    builder.indices.length = faceStart;
    builder.indices.push(...zipped);
  }
}

/** Whether the areas of the triangles from `start` on add up to the area between the two rings. */
function coversRingFaceOnce(builder: Builder, start: number, outer: readonly number[], inner: readonly number[]) {
  const x = (index: number) => builder.positions[index * 3];
  const z = (index: number) => builder.positions[index * 3 + 2];
  const ringArea = (ids: readonly number[]) => {
    let twice = 0;
    for (let index = 0; index + 1 < ids.length; index += 1) twice += x(ids[index]) * z(ids[index + 1]) - x(ids[index + 1]) * z(ids[index]);
    return Math.abs(twice) / 2;
  };
  let covered = 0;
  for (let at = start; at < builder.indices.length; at += 3) {
    const [a, b, c] = [builder.indices[at], builder.indices[at + 1], builder.indices[at + 2]];
    covered += Math.abs((x(b) - x(a)) * (z(c) - z(a)) - (z(b) - z(a)) * (x(c) - x(a))) / 2;
  }
  const between = ringArea(outer) - ringArea(inner);
  return between > 0 && Math.abs(covered - between) <= between * 1e-6 + 1e-9;
}

/** How many even steps round an outline's ring takes besides its corners: enough for the round ends and scallops. */
const OUTLINE_RING_STEPS = 360;

type OutlineRing = { ring: number[]; order: number[] };

/**
 * The walls of a nut body or screw head of outline tiers (#1131), and the flat steps between two tiers - a flange
 * under a hexagon faces up, one over it down. Each ring runs on its outline's own angles, corners included, and closes
 * on a copy of its first point (at angle 0, so the seam does not gape, but ordered as 2 pi for the zip). Returns the
 * rings at the bottom and the top, for the faces there.
 */
function tierWalls(builder: Builder, tiers: readonly ThreadOutlineTier[]): { bottom: OutlineRing; top: OutlineRing } {
  const rings = tiers.map((tier) => {
    const angles = outlineAngles(tier.outline, OUTLINE_RING_STEPS);
    const at = [...angles, 0];
    const order = [...angles, Math.PI * 2];
    const radius = (angle: number) => outlineRadius(tier.outline, angle);
    const lower = ring(builder, at, radius, tier.from);
    const upper = ring(builder, at, radius, tier.to);
    wall(builder, lower, upper);
    const mean = angles.reduce((total, angle) => total + radius(angle), 0) / angles.length;
    return { lower: { ring: lower, order }, upper: { ring: upper, order }, mean };
  });
  for (let index = 0; index + 1 < rings.length; index += 1) {
    const below = rings[index];
    const above = rings[index + 1];
    if (below.mean >= above.mean) zipOrFillRings(builder, above.lower.ring, above.lower.order, below.upper.ring, below.upper.order, true);
    else zipOrFillRings(builder, below.upper.ring, below.upper.order, above.lower.ring, above.lower.order);
  }
  return { bottom: rings[0].lower, top: rings[rings.length - 1].upper };
}

/**
 * Die Gewindeflaeche selbst. Jede Spalte traegt dieselbe Folge von
 * Profilpunkten, nur um den Vorschub einer Teilumdrehung in der Hoehe
 * versetzt - dadurch verbindet Reihe zu Reihe genau die Wendel, und die Naht
 * bei 360 Grad faellt wieder auf den Anfang. Was ueber die Enden hinausragt,
 * faellt auf den Randpunkt derselben Spalte zusammen; die Deckel bleiben eben.
 */
export function threadWall(
  builder: Builder,
  angles: readonly number[],
  bottomY: number,
  topY: number,
  major: number,
  minor: number,
  pitch: number,
  handSign: number,
  inward: boolean,
  limitRadius: (y: number, radius: number) => number,
  subdivisions: number,
  bandHeight: number,
  profilePoints: readonly ThreadProfilePoint[],
  starts = 1,
  startAngleDegrees = 0,
) {
  const profileRadii = profilePoints.map((point) => minor + (major - minor) * point.level);
  const turns = (topY - bottomY) / pitch;
  /*
   * Each column climbs the lead over the turn (#1348): `starts` pitches. The rows still step a
   * pitch at a time, since the threads side by side are one pitch apart, so the column at 360
   * degrees meets the first one `starts` rows of turns further up. Its rows must still reach below
   * the bottom and above the top, hence the turns before and after grow with the starts.
   */
  const lead = pitch * Math.max(1, starts);
  // A positive start angle turns the helix counter-clockwise seen from above (same as a positive Y turn),
  // which moves what was at `angle + startAngle` onto column `angle`. Taken modulo one pitch so the turn
  // window grows by at most one pitch; when 0, the indices and vertices stay bit-for-bit identical.
  const startAngle = normalizeThreadStartAngle(startAngleDegrees);
  const startAdvance = startAngle > 0 ? handSign * (((startAngle / 360) * Math.max(1, starts)) % 1) * pitch : 0;
  const firstTurn = -1 - Math.max(1, starts) - (startAdvance > 0 ? 1 : 0);
  const lastTurn = Math.ceil(turns) + Math.max(1, starts) + (startAdvance < 0 ? 1 : 0);
  const columns: number[][] = [];
  const bottomEdge: number[] = [];
  const topEdge: number[] = [];

  for (let column = 0; column < angles.length; column += 1) {
    const angle = angles[column];
    const advance = handSign * (column / (angles.length - 1)) * lead + startAdvance;
    const bottomRadius = limitRadius(bottomY, profileRadius(-advance / pitch, major, minor, profilePoints));
    const topRadius = limitRadius(topY, profileRadius((topY - bottomY - advance) / pitch, major, minor, profilePoints));
    const bottomVertex = pushVertex(builder, angle, bottomRadius, bottomY);
    const topVertex = pushVertex(builder, angle, topRadius, topY);
    const rows: number[] = [bottomVertex];
    for (let turn = firstTurn; turn <= lastTurn; turn += 1) {
      for (let step = 0; step < profilePoints.length; step += 1) {
        const nextIndex = step + 1;
        const uStart = profilePoints[step].u;
        const uEnd = nextIndex < profilePoints.length ? profilePoints[nextIndex].u : 1;
        const rStart = profileRadii[step];
        const rEnd = nextIndex < profilePoints.length ? profileRadii[nextIndex] : major;
        const segmentY = bottomY + advance + (turn + uStart) * pitch;
        /*
         * Feiner abgetastet wird nur dort, wo der Fasenkegel das Profil
         * beschneidet. Entschieden wird das an der Hoehe des Abschnitts, nicht
         * an der Nummer des Gangs: die Naht bei 360 Grad trifft denselben
         * Abschnitt einen Gang weiter oben, und nur ueber die Hoehe faellt
         * dort dieselbe Entscheidung. Ausserhalb des Bandes wird derselbe
         * Punkt mehrfach eingetragen, damit jede Spalte gleich viele Reihen
         * behaelt - die entarteten Dreiecke daraus fallen beim Verbinden raus.
         */
        // Gerundet, weil beide Seiten der Naht dieselbe Hoehe auf verschiedenem
        // Weg ausrechnen: Liegt sie genau auf der Bandgrenze, kippte sonst die
        // letzte Stelle die Entscheidung nur auf einer Seite - ein T-Stoss.
        const fromBottom = Math.round((segmentY - bottomY) * 1e6) / 1e6;
        const fromTop = Math.round((topY - segmentY) * 1e6) / 1e6;
        const dense = bandHeight > 0 && (fromBottom < bandHeight || fromTop < bandHeight);
        let firstOfSegment = -1;
        for (let sub = 0; sub < subdivisions; sub += 1) {
          if (!dense && sub > 0) {
            rows.push(firstOfSegment);
            continue;
          }
          const fraction = sub / subdivisions;
          const y = bottomY + advance + (turn + uStart + (uEnd - uStart) * fraction) * pitch;
          const vertex = y <= bottomY
            ? bottomVertex
            : y >= topY
              ? topVertex
              : pushVertex(builder, angle, limitRadius(y, rStart + (rEnd - rStart) * fraction), y);
          if (sub === 0) firstOfSegment = vertex;
          rows.push(vertex);
        }
      }
    }
    rows.push(topVertex);
    columns.push(rows);
    bottomEdge.push(bottomVertex);
    topEdge.push(topVertex);
  }

  for (let column = 0; column < columns.length - 1; column += 1) {
    const here = columns[column];
    const next = columns[column + 1];
    for (let row = 0; row < here.length - 1; row += 1) {
      // A left-hand thread is the mirror of a right-hand one, so its facets are split along the other diagonal: along
      // the same one they stood out of a steep flank and a printed pair had less play (Discussion #2770).
      if (handSign > 0) {
        if (inward) quad(builder, next[row], next[row + 1], here[row + 1], here[row]);
        else quad(builder, here[row + 1], next[row + 1], next[row], here[row]);
      } else if (inward) quad(builder, here[row], next[row], next[row + 1], here[row + 1]);
      else quad(builder, here[row], here[row + 1], next[row + 1], next[row]);
    }
  }

  return { bottomEdge, topEdge };
}

export type HelicalShaftOptions = {
  major: number;
  minor: number;
  pitch: number;
  height: number;
  starts: number;
  handSign: 1 | -1;
  chamfer: number;
  profile: readonly ThreadProfilePoint[];
  quality?: number;
  bore?: ShaftBore | null;
};

/**
 * Watertight helical shaft mesh with 45 degree end chamfers and optional shaped bore (worm gear, Discussion #2603).
 * Uses the same `threadWall` builder as external threads so seam, multi-start lead and chamfers match `threadPartSolid`.
 */
export function createHelicalShaftGeometry({
  major,
  minor,
  pitch,
  height,
  starts,
  handSign,
  chamfer,
  profile,
  quality = 48,
  bore = null,
}: HelicalShaftOptions) {
  const safeHeight = Math.max(0.01, height);
  const safeQuality = Math.max(16, Math.round(quality));
  const safeChamfer = Math.max(0, Math.min(chamfer, Math.max(0, major - 0.05), safeHeight * 0.49));
  const angles = Array.from({ length: safeQuality + 1 }, (_, index) => (index === safeQuality ? 0 : (index / safeQuality) * Math.PI * 2));
  const limitRadius = (y: number, radius: number) => {
    if (safeChamfer <= 0) return radius;
    const fromBottom = major - Math.max(0, safeChamfer - y);
    const fromTop = major - Math.max(0, safeChamfer - (safeHeight - y));
    return Math.min(radius, fromBottom, fromTop);
  };
  const builder: Builder = { positions: [], indices: [] };
  const bandHeight = safeChamfer > 0 ? safeChamfer + pitch : 0;
  const { bottomEdge, topEdge } = threadWall(
    builder,
    angles,
    0,
    safeHeight,
    major,
    minor,
    pitch,
    handSign,
    false,
    limitRadius,
    safeChamfer > 0 ? 4 : 1,
    bandHeight,
    profile,
    starts,
  );
  if (bore && bore.radius > 0) {
    const ringPoints = shaftBoreRing(bore, (2 * Math.PI) / safeQuality);
    const closed = [...ringPoints, ringPoints[0]];
    const boreBottom = closed.map((point) => {
      const index = builder.positions.length / 3;
      builder.positions.push(point.x, 0, point.z);
      return index;
    });
    const boreTop = closed.map((point) => {
      const index = builder.positions.length / 3;
      builder.positions.push(point.x, safeHeight, point.z);
      return index;
    });
    wall(builder, boreBottom, boreTop, true);
    fillFaceBetweenRings(builder, bottomEdge, boreBottom, false);
    fillFaceBetweenRings(builder, topEdge, boreTop, true);
  } else {
    capFan(builder, bottomEdge, 0, false);
    capFan(builder, topEdge, safeHeight, true);
  }
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(builder.positions, 3));
  indexed.setIndex(builder.indices);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(12));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}

export type ThreadFootprintPatch = ThreadShapeFields & { width: number; depth: number };

/**
 * Breite und Tiefe gehoeren beim Gewinde dem Durchmesser, nicht umgekehrt. Ein
 * Zug am Anfasser im Arbeitsbereich schreibt aber direkt in Breite und Tiefe -
 * deshalb wird er hier in einen gleichmaessigen Massstab zurueckgerechnet und
 * wandert in Durchmesser, Steigung und Kopfhoehe. So bleibt das Gewinde rund,
 * ein ovales kann gar nicht erst entstehen, und der Auswahlrahmen sitzt wieder
 * genau auf dem Koerper.
 */
export function threadFootprintPatch(shape: ThreadShapeFields & { width?: number; depth?: number }): ThreadFootprintPatch {
  const settings = threadSettings(shape);
  const natural = threadNaturalFootprint(settings);
  const { width: widthFactor, depth: depthFactor } = storedFootprintFactors(shape, settings, natural);
  const drift = Math.max(Math.abs(widthFactor - 1), Math.abs(depthFactor - 1));
  const scaled = drift < 1e-6 ? settings : (() => {
    const factor = Math.max(0.01, (widthFactor + depthFactor) / 2);
    const diameter = normalizeThreadDiameter(settings.diameter * factor);
    const pitch = normalizeThreadPitch(settings.pitch * factor, diameter);
    const head: HeadShape = { role: settings.role, head: settings.head, diameter, pitch };
    const headHeight = normalizeThreadHeadHeight(settings.headHeight * factor, head);
    const chamferShape = { role: head.role, diameter: head.diameter, pitch: head.pitch, profile: settings.profile, clearance: settings.clearance };
    const chamfer = normalizeThreadChamfer(settings.chamfer * factor, chamferShape);
    const chamferLow = normalizeThreadChamfer(settings.chamferLow * factor, chamferShape);
    const gripFields = {
      threadNutSize: settings.nutSize * factor,
      threadWingWidth: settings.wingWidth * factor,
      threadKnobLobes: settings.knobLobes,
      threadKnobNotch: settings.knobNotch * factor,
    };
    const drive = threadDriveSettings({
      ...gripFields,
      threadHeadDiameter: settings.headDiameter * factor,
      threadDrive: settings.drive,
      threadDriveSize: settings.driveSize * factor,
      threadDriveDepth: settings.driveDepth * factor,
    }, { ...head, headHeight });
    const grip = threadGripSettings(gripFields, { ...head, headDiameter: drive.headDiameter, clearance: settings.clearance, chamfer, chamferLow });
    const collar = threadCollarSettings({
      threadCollarHeight: settings.collarHeight * factor,
      threadCollarDiameter: settings.collarDiameter * factor,
    }, { ...head, headHeight, headDiameter: drive.headDiameter, clearance: settings.clearance, chamfer, ...grip });
    const quality = threadShapeQuality(shape, diameter, settings.profile, settings.flankAngle);
    return {
      ...settings,
      diameter,
      pitch,
      quality,
      starts: normalizeThreadStarts(settings.starts, diameter, pitch, settings.taper),
      axialClearance: normalizeThreadAxialClearance(settings.axialClearance, pitch),
      depth: normalizeThreadDepth(settings.depth * factor, pitch, diameter, settings.flankAngle),
      headHeight,
      chamfer,
      chamferLow,
      headChamfer: normalizeThreadHeadChamfer(settings.headChamfer * factor, { ...head, headHeight, ...drive, clearance: settings.clearance, chamfer, chamferLow, profile: settings.profile, ...collar, quality }),
      ...drive,
      ...grip,
      ...collar,
    };
  })();
  const footprint = drift < 1e-6 ? natural : threadNaturalFootprint(scaled);
  return {
    width: footprint.width,
    depth: footprint.depth,
    threadRole: scaled.role,
    threadHead: scaled.head,
    threadHand: scaled.hand,
    threadProfile: scaled.profile,
    threadDiameter: scaled.diameter,
    threadPitch: scaled.pitch,
    // One start stays unset, as it always was.
    ...(scaled.starts > 1 || shape.threadStarts !== undefined ? { threadStarts: scaled.starts } : {}),
    ...(scaled.startAngle > 0 || shape.threadStartAngle !== undefined ? { threadStartAngle: scaled.startAngle } : {}),
    threadClearance: scaled.clearance,
    threadBoltClearance: scaled.boltClearance,
    threadAxialClearance: scaled.axialClearance,
    threadDepth: scaled.depth,
    threadFlankAngle: scaled.flankAngle,
    threadQuality: scaled.quality,
    ...(shape.threadQualityAuto === undefined ? {} : { threadQualityAuto: shape.threadQualityAuto }),
    threadHeadHeight: scaled.headHeight,
    threadChamfer: scaled.chamfer,
    threadChamferBottom: scaled.chamferLow,
    threadHeadChamfer: scaled.headChamfer,
    // Unset, they follow the size; a body pulled bigger takes them along as measured.
    ...(drift < 1e-6
      ? { threadHeadDiameter: shape.threadHeadDiameter, threadDrive: shape.threadDrive, threadDriveSize: shape.threadDriveSize, threadDriveDepth: shape.threadDriveDepth }
      : { threadHeadDiameter: scaled.headDiameter, threadDrive: scaled.drive, threadDriveSize: scaled.driveSize, threadDriveDepth: scaled.driveDepth }),
    // The wings and the knob: a measure of its own grows with a pull, one never set goes on following the size. A round
    // nut's own width does not grow in step with the thread, so a pull writes it down.
    ...(shape.threadNutSize === undefined && !(drift >= 1e-6 && scaled.role === "nut" && threadNutShape(scaled.head) === "round") ? {} : { threadNutSize: scaled.nutSize }),
    ...(shape.threadWingWidth === undefined ? {} : { threadWingWidth: scaled.wingWidth }),
    ...(shape.threadKnobLobes === undefined ? {} : { threadKnobLobes: scaled.knobLobes }),
    ...(shape.threadKnobNotch === undefined ? {} : { threadKnobNotch: scaled.knobNotch }),
    ...(drift < 1e-6 || shape.threadCollarHeight === undefined
      ? { threadCollarHeight: shape.threadCollarHeight, threadCollarDiameter: shape.threadCollarDiameter }
      : { threadCollarHeight: scaled.collarHeight, threadCollarDiameter: shape.threadCollarDiameter === undefined ? undefined : scaled.collarDiameter }),
  };
}

/**
 * The thread fields for `shape` at a new nominal diameter while keeping pitch, thread depth, profile,
 * clearances, hand, starts and chamfers as chosen (only clamped where the normalize functions demand it).
 * Standard head, nut and collar measures follow the new diameter; custom ones stay within valid limits.
 */
export function threadWithDiameter(shape: ThreadShapeFields, diameter: number): ThreadFootprintPatch {
  const before = threadSettings(shape);
  const nextDiameter = normalizeThreadDiameter(diameter);
  const pitch = normalizeThreadPitch(before.pitch, nextDiameter);
  const headHeight = threadHeadHeightAfter(before, {
    role: before.role,
    head: before.head,
    diameter: nextDiameter,
    pitch,
    headHeight: before.headHeight,
  });
  const resolved = threadSettings({
    ...shape,
    threadDiameter: nextDiameter,
    threadPitch: pitch,
    threadHeadHeight: headHeight,
  });
  const footprint = threadNaturalFootprint(resolved);
  return {
    width: footprint.width,
    depth: footprint.depth,
    threadRole: resolved.role,
    threadHead: resolved.head,
    threadHand: resolved.hand,
    threadProfile: resolved.profile,
    threadDiameter: resolved.diameter,
    threadPitch: resolved.pitch,
    ...(resolved.starts > 1 || shape.threadStarts !== undefined ? { threadStarts: resolved.starts } : {}),
    ...(resolved.startAngle > 0 || shape.threadStartAngle !== undefined ? { threadStartAngle: resolved.startAngle } : {}),
    threadClearance: resolved.clearance,
    threadBoltClearance: resolved.boltClearance,
    threadAxialClearance: resolved.axialClearance,
    threadDepth: resolved.depth,
    threadFlankAngle: resolved.flankAngle,
    threadQuality: resolved.quality,
    ...(shape.threadQualityAuto === undefined ? {} : { threadQualityAuto: shape.threadQualityAuto }),
    threadHeadHeight: resolved.headHeight,
    threadChamfer: resolved.chamfer,
    threadChamferBottom: resolved.chamferLow,
    threadHeadChamfer: resolved.headChamfer,
    threadHeadDiameter: shape.threadHeadDiameter === undefined ? undefined : resolved.headDiameter,
    threadDrive: shape.threadDrive === undefined ? undefined : resolved.drive,
    threadDriveSize: shape.threadDriveSize === undefined ? undefined : resolved.driveSize,
    threadDriveDepth: shape.threadDriveDepth === undefined ? undefined : resolved.driveDepth,
    ...(shape.threadNutSize === undefined ? {} : { threadNutSize: resolved.nutSize }),
    ...(shape.threadWingWidth === undefined ? {} : { threadWingWidth: resolved.wingWidth }),
    ...(shape.threadKnobLobes === undefined ? {} : { threadKnobLobes: resolved.knobLobes }),
    ...(shape.threadKnobNotch === undefined ? {} : { threadKnobNotch: resolved.knobNotch }),
    threadCollarHeight: shape.threadCollarHeight === undefined ? undefined : resolved.collarHeight,
    threadCollarDiameter: shape.threadCollarDiameter === undefined ? undefined : resolved.collarDiameter,
  };
}

/**
 * The thread's crest (major) and root (minor) radii and the axial span of its threaded shaft
 * (from `shaftBottom` to `height`, in local Y), used to test whether a round companion body's wall
 * sits on the thread.
 */
export function threadWallBounds(shape: ThreadShapeFields & { height: number }) {
  const settings = threadSettings(shape);
  const height = Math.max(0.05, finite(shape.height, 0.05));
  const allowance = radialAllowance(settings);
  const baseProfile = settings.profile === "custom" ? customThreadProfile(settings.pitch, settings.depth, settings.flankAngle) : threadProfileSpec(settings.profile);
  const major = Math.max(0.05, settings.diameter / 2 + allowance);
  const minor = Math.max(0.02, Math.min(major - 0.01, major - settings.pitch * baseProfile.depthPerPitch));
  const headHeight = Math.min(height * 0.9, settings.headHeight);
  const collarRoom = Math.min(settings.collarHeight, Math.max(0, height * 0.9 - headHeight));
  const collarHeight = (settings.role === "screw" || settings.role === "nut") && collarRoom >= 0.05 ? collarRoom : 0;
  const shaftBottom = settings.role === "screw" ? headHeight + collarHeight : 0;
  return {
    diameter: settings.diameter,
    major,
    minor,
    taper: settings.taper,
    shaftBottom,
    height,
  };
}

export type ThreadGeometryOptions = ThreadShapeFields & {
  width: number;
  depth: number;
  height: number;
};

/**
 * Every measure the thread body is built from, worked out once from the
 * shape: the display mesh below and the exact CAD body
 * (`cadModifierThreadForShape`, `threadSolid.ts`) both take them from here,
 * so the two cannot drift apart.
 */
export function threadBuildPlan(options: ThreadGeometryOptions) {
  const settings = threadSettings(options);
  const height = Math.max(0.05, finite(options.height, 0.05));
  const spec = threadSizeSpec(settings.diameter, settings.pitch);
  const allowance = radialAllowance(settings);
  const baseProfile = settings.profile === "custom" ? customThreadProfile(settings.pitch, settings.depth, settings.flankAngle) : threadProfileSpec(settings.profile);
  // A nut or tapped hole is cut with a body whose teeth are wider along the axis by the play (#256).
  const axialPlay = (settings.role === "bore" || settings.role === "nut") && settings.axialClearance > 1e-6;
  const profile = axialPlay
    ? { depthPerPitch: baseProfile.depthPerPitch, points: widenThreadProfile(baseProfile.points, settings.axialClearance / settings.pitch) }
    : baseProfile;
  const major = Math.max(0.05, settings.diameter / 2 + allowance);
  const minor = Math.max(0.02, Math.min(major - 0.01, major - settings.pitch * profile.depthPerPitch));
  // Mit +1 steigt die Wendel, wenn der Winkel von +x nach +z waechst - um die
  // Hochachse +y ist das linksherum. Ein Rechtsgewinde laeuft also mit -1.
  const handSign = settings.hand === "left" ? 1 : -1;

  const headHeight = Math.min(height * 0.9, settings.headHeight);
  // The collar (#1152) sits on the head; a body pulled short keeps a piece of thread above it. A nut's (#1175) is its
  // top part: the body under it is the height less the collar, and the thread runs through both.
  const collarRoom = Math.min(settings.collarHeight, Math.max(0, height * 0.9 - headHeight));
  const collarHeight = (settings.role === "screw" || settings.role === "nut") && collarRoom >= 0.05 ? collarRoom : 0;
  const bodyHeight = settings.role === "nut" ? height - collarHeight : height;
  const collarRadius = settings.collarDiameter / 2;
  const shaftBottom = settings.role === "screw" ? headHeight + collarHeight : 0;
  const chamfer = Math.min(settings.chamfer, (height - shaftBottom) * 0.45);
  const chamferLow = Math.min(settings.chamferLow, (height - shaftBottom) * 0.45);
  // Am Schraubenkopf gibt es nichts zu brechen; dort sitzt der Kopf.
  const chamferBottom = settings.role !== "screw";
  // Nach innen geschnittene Gewinde bekommen die Fase andersherum: dort muss
  // der Werkzeugkoerper weiter werden, nicht schmaler.
  const inward = settings.role === "bore" || settings.role === "nut";
  /*
   * A tapered thread (Discussion #1267) is 1 in 16 on the diameter: every radius of it, crest,
   * flank and root, shrinks by 1/32 of the way from its wide end. That end has the set diameter, so
   * nothing grows past the straight thread. An outside thread is wide where it starts (at the head
   * or the bottom) and narrows to its tip at the top; an inside one is wide at its mouth at the top,
   * where the pipe comes in from above, and narrows downwards. The shift at height y is
   * `taperSlope * (y - taperAt)`; mesh and exact body both take it from here.
   */
  const taperSlope = settings.taper ? ((inward ? 1 : -1) * THREAD_TAPER_PER_DIAMETER) / 2 : 0;
  const taperAt = inward ? height : shaftBottom;

  /*
   * Die Aussenfase: zwei Kegel um die Achse, einer an jedem Ende. Jeder
   * beginnt an der Stirnflaeche als Kreis vom Radius `faceRadius` und geht mit
   * 45 Grad auf, bis er die Flanke trifft - beim Sechskant an den Ecken tiefer
   * als an den Schluesselflaechen, genau wie eine gedrehte Fase. Die Grenze
   * rechnet mit dem Normmass; hier steht die wirkliche Hoehe, also wird noch
   * einmal nachgeschnitten, falls jemand den Koerper flacher gezogen hat.
   */
  const rimRadii = headRingRadii(settings);
  const rimRoom = Math.max(0, bodyHeight * 0.35 - (rimRadii.circumscribed - rimRadii.inscribed));
  const rimChamfer = Math.min(settings.headChamfer, rimRoom);
  // Dieselbe Fase wie an der Mutter, nur in der Hoehe des Kopfes.
  const headRoom = Math.max(0, headHeight * 0.35 - (rimRadii.circumscribed - rimRadii.inscribed));
  const headChamfer = Math.min(settings.headChamfer, headRoom);
  // Der Antrieb sitzt in der freien Kopfflaeche (#1052); ein flacher
  // gezogener Koerper nimmt ihm hoechstens die Tiefe.
  const socketDepth = settings.role === "screw" && settings.drive !== "none" ? Math.min(settings.driveDepth, headHeight * 0.9) : 0;
  const driveOutline = socketDepth > 0.05 ? threadDriveOutline(settings.drive, settings.driveSize) : null;
  const natural = threadNaturalFootprint(settings);
  const stored = storedFootprintFactors(options, settings, natural);
  // A hole with the frame it was stored with (see storedFootprintFactors) is as wide as its measures say.
  const storedFrame = stored.width === 1 && stored.depth === 1 && Math.abs(options.width - natural.width) > 1e-6;
  return {
    tiers: threadOutlineTiers(settings, bodyHeight, headHeight, { radius: collarRadius, height: collarHeight }),
    settings,
    height,
    bodyHeight,
    spec,
    profile,
    axialPlay,
    major,
    minor,
    handSign,
    headHeight,
    collarHeight,
    collarRadius,
    shaftBottom,
    chamfer,
    chamferLow,
    chamferBottom,
    inward,
    taperSlope,
    taperAt,
    rimRadii,
    rimChamfer,
    rimBroken: rimChamfer > 0.001,
    rimFaceRadius: rimRadii.inscribed - rimChamfer,
    headChamfer,
    headBroken: headChamfer > 0.001,
    headFaceRadius: rimRadii.inscribed - headChamfer,
    headCrown: threadHeadDiameter(settings) / 2,
    socketDepth,
    hasSocket: driveOutline !== null,
    driveOutline,
    scaleX: storedFrame ? 1 : Math.max(0.01, finite(options.width, natural.width)) / Math.max(Number.EPSILON, natural.width),
    scaleZ: storedFrame ? 1 : Math.max(0.01, finite(options.depth, natural.depth)) / Math.max(Number.EPSILON, natural.depth),
  };
}

export function createThreadGeometry(options: ThreadGeometryOptions) {
  const plan = threadBuildPlan(options);
  const { settings, height, bodyHeight, spec, profile, major, minor, handSign, headHeight, shaftBottom, chamfer, chamferLow, chamferBottom, inward } = plan;
  // Any chamfer above zero counts, however small: a zero-width cone leaves the mouth exactly as wide as the outer diameter (forum, 14.10.2026).
  const lowBroken = chamferBottom && chamferLow > 0;
  const topBroken = chamfer > 0;
  // A cone at a mouth of an inside thread goes on, at 45 degrees, down to the core: it ends where
  // it has cut the crests away, not on a ledge at the outer diameter (#269).
  // A tapered thread (#1267): every radius at height y shifted alike (every point of the thread wall goes through
  // limitRadius, so the shift goes in there), and each chamfer cone starts at 45 degrees from the outer diameter at its
  // own end face, as the exact body cuts it.
  const { taperSlope, taperAt } = plan;
  const shift = (y: number) => taperSlope * (y - taperAt);
  const majorLow = major + shift(shaftBottom);
  const majorTop = major + shift(height);
  const limitRadius = !lowBroken && !topBroken
    ? (y: number, radius: number) => Math.max(0.02, radius + shift(y))
    : inward
      ? (y: number, radius: number) => {
        const fromBottom = lowBroken ? majorLow + chamferLow - (y - shaftBottom) : -Infinity;
        const fromTop = topBroken ? majorTop + chamfer - (height - y) : -Infinity;
        // Below the core the cone cuts nothing: the larger radius is the wall's own, which a long taper never takes past the axis.
        return Math.max(0.02, radius + shift(y), fromBottom, fromTop);
      }
      : (y: number, radius: number) => {
        const fromBottom = lowBroken ? majorLow - chamferLow + (y - shaftBottom) : Infinity;
        const fromTop = topBroken ? majorTop - chamfer + (height - y) : Infinity;
        const cone = Math.min(fromBottom, fromTop);
        const here = Math.max(0.02, radius + shift(y));
        return here <= cone ? here : Math.min(here, Math.max(0.05, cone));
      };
  const spanTurns = Math.ceil((height - shaftBottom) / settings.pitch) + 2 + 2 * settings.starts;
  const bandHeight = !lowBroken && !topBroken ? 0 : Math.max(topBroken ? chamfer : 0, lowBroken ? chamferLow : 0) + settings.pitch;
  const subdivisions = bandHeight > 0 ? CHAMFER_SUBDIVISIONS : 1;
  const denseSpan = Math.min(spanTurns, Math.ceil(bandHeight / settings.pitch) * 2 + 2);
  const pointsPerTurn = profile.points.length;
  const rows = ((spanTurns - denseSpan) * pointsPerTurn + denseSpan * pointsPerTurn * subdivisions) + 2;
  const requested = normalizeThreadQuality(settings.quality);
  const vertexBudget = MAX_THREAD_VERTICES * Math.max(1, settings.diameter / THREAD_DIAMETER_SLIDER_MAX);
  const affordable = Math.floor(vertexBudget / Math.max(1, rows) / 6) * 6;
  const segments = clamp(Math.min(requested, affordable), MIN_THREAD_QUALITY, MAX_THREAD_QUALITY);
  // Die letzte Spalte liegt wieder bei null statt bei zwei Pi: sonst weicht
  // ihr Sinus um ein Rechenkorn ab und die Naht klafft, wenn auch nur um
  // ein Zehnbillionstel Millimeter.
  const angles = Array.from({ length: segments + 1 }, (_, index) => ((index % segments) / segments) * Math.PI * 2);

  const builder: Builder = { positions: [], indices: [] };

  const { rimBroken, rimFaceRadius } = plan;
  // The bore's and the shaft's columns, ordered round for a zip with an outline's ring.
  const columnOrder = angles.map((_, index) => (index / segments) * Math.PI * 2);

  if (settings.role === "nut" && plan.tiers) {
    const { bottom, top } = tierWalls(builder, plan.tiers);
    const bore = threadWall(builder, angles, 0, height, major, minor, settings.pitch, handSign, true, limitRadius, subdivisions, bandHeight, profile.points, settings.starts, settings.startAngle);
    zipOrFillRings(builder, bore.bottomEdge, columnOrder, bottom.ring, bottom.order);
    if (plan.collarHeight > 0) {
      // The nut's collar (#1175): a step in from the body's top, its wall, and the top face round the bore.
      const collarBottom = ring(builder, angles, () => plan.collarRadius, bodyHeight);
      const collarTop = ring(builder, angles, () => plan.collarRadius, height);
      zipOrFillRings(builder, collarBottom, columnOrder, top.ring, top.order, true);
      wall(builder, collarBottom, collarTop);
      capRing(builder, bore.topEdge, collarTop, true);
    } else {
      zipOrFillRings(builder, bore.topEdge, columnOrder, top.ring, top.order, true);
    }
  } else if (settings.role === "screw" && plan.tiers) {
    const shaft = threadWall(builder, angles, shaftBottom, height, major, minor, settings.pitch, handSign, false, limitRadius, subdivisions, bandHeight, profile.points, settings.starts, settings.startAngle);
    capFan(builder, shaft.topEdge, height, true);
    const { bottom, top } = tierWalls(builder, plan.tiers);
    zipOrFillRings(builder, shaft.bottomEdge, columnOrder, top.ring, top.order, true);
    if (plan.driveOutline) {
      const outline = threadDriveOutlinePoints(plan.driveOutline);
      const driveAngles = outline.map(([x, z], index) => index === outline.length - 1 ? Math.PI * 2 : wrapAngle(Math.atan2(z, x)));
      const driveRing = (y: number) => outline.map(([x, z]) => {
        const index = builder.positions.length / 3;
        builder.positions.push(x, y, z);
        return index;
      });
      const socketMouth = driveRing(0);
      const socketFloor = driveRing(plan.socketDepth);
      // Zipped by angle, a corner of the drive is joined to all of the outline up to the drive's next corner: off the
      // axis it does not see into the far end of a star knob's scallop or past a wing head's hub, and triangles fold over.
      zipOrFillRings(builder, socketMouth, driveAngles, bottom.ring, bottom.order);
      wall(builder, socketMouth, socketFloor, true);
      capFan(builder, socketFloor, plan.socketDepth, false);
    } else {
      capFan(builder, bottom.ring, 0, false);
    }
  } else if (settings.role === "nut") {
    const outerRadiusAt = (angle: number) => hexRadius(angle, spec.acrossFlats);
    const outerBottom = rimBroken
      ? ring(builder, angles, () => rimFaceRadius, 0)
      : ring(builder, angles, outerRadiusAt, 0);
    const outerTop = rimBroken
      ? ring(builder, angles, () => rimFaceRadius, bodyHeight)
      : ring(builder, angles, outerRadiusAt, bodyHeight);
    if (rimBroken) {
      const flankeUnten = angles.map((angle) => pushVertex(builder, angle, outerRadiusAt(angle), outerRadiusAt(angle) - rimFaceRadius));
      const flankeOben = angles.map((angle) => pushVertex(builder, angle, outerRadiusAt(angle), bodyHeight - (outerRadiusAt(angle) - rimFaceRadius)));
      wall(builder, outerBottom, flankeUnten);
      wall(builder, flankeUnten, flankeOben);
      wall(builder, flankeOben, outerTop);
    } else {
      wall(builder, outerBottom, outerTop);
    }
    const bore = threadWall(builder, angles, 0, height, major, minor, settings.pitch, handSign, true, limitRadius, subdivisions, bandHeight, profile.points, settings.starts, settings.startAngle);
    capRing(builder, bore.bottomEdge, outerBottom, false);
    if (plan.collarHeight > 0) {
      // The nut's collar (#1175), as the screw's: a step in from the top face, its wall, the face round the bore.
      const collarBottom = ring(builder, angles, () => plan.collarRadius, bodyHeight);
      const collarTop = ring(builder, angles, () => plan.collarRadius, height);
      capRing(builder, collarBottom, outerTop, true);
      wall(builder, collarBottom, collarTop);
      capRing(builder, bore.topEdge, collarTop, true);
    } else {
      capRing(builder, bore.topEdge, outerTop, true);
    }
  } else if (settings.role === "screw") {
    const shaft = threadWall(builder, angles, shaftBottom, height, major, minor, settings.pitch, handSign, false, limitRadius, subdivisions, bandHeight, profile.points, settings.starts, settings.startAngle);
    capFan(builder, shaft.topEdge, height, true);

    const headRadiusAt = (angle: number, y: number) => {
      if (settings.head === "hex") return hexRadius(angle, settings.headDiameter);
      if (settings.head === "countersunk") {
        const progress = headHeight > 0 ? y / headHeight : 1;
        const crown = plan.headCrown;
        return crown + (settings.diameter / 2 - crown) * progress;
      }
      return settings.headDiameter / 2;
    };
    // A thread with too many rows for the quality asked is built with fewer columns, the head too: its chamfer then stops
    // where it does for those columns, or a drive's corner came out through the face (Antigravity, 04.12.2026).
    const headChamfer = segments < requested && plan.headBroken && plan.driveOutline
      ? Math.min(plan.headChamfer, threadHeadChamferLimits({ ...settings, quality: segments }).max)
      : plan.headChamfer;
    const gebrochen = headChamfer > 0.001;
    const faceRadius = plan.rimRadii.inscribed - headChamfer;
    const headBottom = gebrochen
      ? ring(builder, angles, () => faceRadius, 0)
      : ring(builder, angles, (angle) => headRadiusAt(angle, 0), 0);
    const headTop = gebrochen
      ? ring(builder, angles, () => faceRadius, headHeight)
      : ring(builder, angles, (angle) => headRadiusAt(angle, headHeight), headHeight);
    if (gebrochen) {
      const flankeUnten = angles.map((angle) => {
        const flankRadius = headRadiusAt(angle, 0);
        return pushVertex(builder, angle, flankRadius, flankRadius - faceRadius);
      });
      const flankeOben = angles.map((angle) => {
        const flankRadius = headRadiusAt(angle, headHeight);
        return pushVertex(builder, angle, flankRadius, headHeight - (flankRadius - faceRadius));
      });
      wall(builder, headBottom, flankeUnten);
      wall(builder, flankeUnten, flankeOben);
      wall(builder, flankeOben, headTop);
    } else {
      wall(builder, headBottom, headTop);
    }
    if (plan.collarHeight > 0) {
      // The collar (#1152): a step up from the head, its wall, and the step in to the shaft.
      const collarBottom = ring(builder, angles, () => plan.collarRadius, headHeight);
      const collarTop = ring(builder, angles, () => plan.collarRadius, shaftBottom);
      capRing(builder, collarBottom, headTop, true);
      wall(builder, collarBottom, collarTop);
      capRing(builder, shaft.bottomEdge, collarTop, true);
    } else {
      capRing(builder, shaft.bottomEdge, headTop, true);
    }

    const socketDepth = plan.socketDepth;
    if (plan.driveOutline) {
      // The drive has corners of its own, off the head's columns: its rings
      // run on its own points, and the face between is zipped by angle.
      const outline = threadDriveOutlinePoints(plan.driveOutline);
      const driveAngles = outline.map(([x, z], index) => index === outline.length - 1 ? Math.PI * 2 : wrapAngle(Math.atan2(z, x)));
      const driveRing = (y: number) => outline.map(([x, z]) => {
        const index = builder.positions.length / 3;
        builder.positions.push(x, y, z);
        return index;
      });
      const socketMouth = driveRing(0);
      const socketFloor = driveRing(socketDepth);
      // A torx's lobes, or a drive whose corners come near a chamfered head's few columns, do not see all of the ring
      // between: zipped by angle, triangles there folded over (Antigravity, 04.12.2026, measured on round and hex heads
      // from 12 to 36 columns). Such a face is filled as an outline with a hole, as a knob's or a wing's is.
      zipOrFillRings(builder, socketMouth, driveAngles, headBottom, angles.map((_, index) => (index / segments) * Math.PI * 2));
      wall(builder, socketMouth, socketFloor, true);
      capFan(builder, socketFloor, socketDepth, false);
    } else {
      capFan(builder, headBottom, 0, false);
    }
  } else {
    const rod = threadWall(builder, angles, 0, height, major, minor, settings.pitch, handSign, false, limitRadius, subdivisions, bandHeight, profile.points, settings.starts, settings.startAngle);
    capFan(builder, rod.bottomEdge, 0, false);
    capFan(builder, rod.topEdge, height, true);
  }

  const { scaleX, scaleZ } = plan;
  if (scaleX !== 1 || scaleZ !== 1) {
    for (let offset = 0; offset < builder.positions.length; offset += 3) {
      builder.positions[offset] *= scaleX;
      builder.positions[offset + 2] *= scaleZ;
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(builder.positions, 3));
  indexed.setIndex(builder.indices);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(20));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
