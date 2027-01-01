// Types for vase-geometry.mjs: the vase core, kept the same as in the stand-alone vase tool
// so both build the same body. Only what the editor uses is declared here.

import type { ShadeField, ShadePhotos } from "@/lib/lithophane/shade";
import type { VaseOwnPicture } from "./vase-own-picture.mjs";
export type { VaseOwnPicture };

export type VaseNumberKey =
  | "height" | "diameter" | "endTop" | "endTopWidth" | "endBottom" | "endBottomWidth" | "ribCount" | "ribDepth" | "grooveWidth" | "twist" | "swayAngle" | "swayCount"
  | "sectionZoneFrom" | "sectionZoneTo" | "sectionZoneFade"
  | "section2Sides" | "section2Round" | "section2Waves" | "section2WaveAmp" | "section2From" | "section2To"
  | "waveAmplitude" | "waveCount" | "zoneFrom" | "zoneTo" | "zoneFade" | "wall" | "bottom" | "rimEdgeSize" | "baseEdgeSize"
  | "drainHoles" | "drainDiameter" | "drainCenterDiameter" | "drainRingDiameter" | "drainStartAngle" | "floorSlope" | "footHeight" | "rubberFeet" | "rubberFootDiameter" | "rubberFootDepth" | "rubberFootRingDiameter" | "rubberFootStartAngle"
  | "legCount" | "legHeight" | "legDiameter" | "legSplay" | "legInset" | "fitClearance"
  | "saucerGap" | "saucerHeight" | "saucerWall" | "saucerRise" | "magnetDiameter" | "magnetHeight" | "insertWall" | "insertStandoff" | "reservoirHeight" | "tubeDiameter" | "frogHole"
  | "lidClearance" | "lidThickness" | "lidDepth" | "threadPitch" | "lidHeight"
  | "cutoutSize" | "cutoutWeb" | "cutoutFrom" | "cutoutTo" | "cutoutAspect" | "cutoutSeed"
  | "lampHole" | "lampSpokes" | "lampRing" | "lampSpokeWidth" | "lampWallScrew" | "lampBulbDiameter" | "lampBulbLength" | "lampBaseHeight" | "lampBaseWidth" | "lampBaseRibs" | "lampDisc" | "lampDiscHeight" | "puckDiameter" | "lampNotch" | "lampNotchHeight"
  | "reinforceCount" | "reinforceDepth" | "slitWidth" | "lineWidth"
  | "polySides" | "polyRound" | "sectionWaves" | "sectionWaveAmp" | "sectionFinWidth" | "drawRepeat"
  | "stripeTurn" | "stripeCount" | "stripeWidth" | "stripeDepth"
  | "voronoiCell" | "voronoiGap" | "voronoiDepth" | "voronoiSeed"
  | "lowpolyAround" | "lowpolyRows" | "lowpolyJitter" | "lowpolySeed"
  | "reliefDepth" | "patternCount" | "patternTwist" | "patternAspect" | "patternWidth" | "patternGroup"
  | "leafSize" | "leafOverlap" | "leafTilt" | "leafCurve" | "leafAspect";

export type VaseChoiceKey =
  | "profile" | "purpose" | "endForm" | "ribShape" | "twistMode" | "twistAlong" | "material" | "sectionOutside"
  | "section2" | "section2WaveStyle" | "body" | "innerShape" | "rimEdge" | "baseEdge"
  | "drainCenter" | "legMode" | "legShape" | "saucerMode" | "saucerRibs" | "saucerSpout" | "saucerGrip" | "saucerForm" | "saucerHold" | "wallMount" | "insertMode"
  | "lidMode" | "lidGrip" | "lidKnob" | "quality" | "cutout" | "cutoutEdge" | "watertight" | "printView" | "lamp" | "lampSocket" | "lampBulb" | "lampBaseShape" | "lampBaseLight" | "reinforce"
  | "section" | "sectionWaveStyle" | "drawSymmetry" | "effect" | "stripeStyle"
  | "leafShape" | "leafLayout" | "leafVeins" | "printFriendly" | "patternInvert" | "leafFixed"
  | "patternText" | "patternFit";

/** A point of a drawn cross-section in the unit circle: a corner, or round with an optional handle (tx, ty; ix, iy before it). */
export type VaseDrawPoint = { x: number; y: number; corner: boolean; tx?: number; ty?: number; ix?: number; iy?: number };

export type VaseSettings = Record<VaseNumberKey, number> & Record<VaseChoiceKey, string> & {
  /** Drawn body (profile "gezeichnet"): [height 0..1, radius 0..1, kind?, slope?, slope before?]; a slope of null is straight. */
  profilePoints: (number | null)[][] | null;
  /** Drawn cross-section (section "gezeichnet"). */
  drawPoints: VaseDrawPoint[] | null;
  /** Twist as a curve (twistMode "kurve"): [height 0..1, angle in degrees, kind?, slope?, slope before?]; a slope of null is straight. */
  twistPoints: (number | null)[][] | null;
  /** One's own leaf (leafShape "eigen"): [along 0..1, half width 0..1]. */
  leafPoints: number[][] | null;
  /** One's own picture for the relief (effect "bild"), see vase-own-picture.mjs; null: none yet. */
  patternImage: VaseOwnPicture | null;
  /** Photos in the wall of a lampshade (lib/lithophane/shade.ts); null: none. The core carries them along as they are. */
  photoWall: ShadePhotos | null;
  /** Version gate for vases created since 1.209.0 (slit chord clamp, aligned segment cap, wavy spoke-window refinement); missing on older saved designs so released vases stay bit-identical. */
  vaseV2?: true;
};

export const DEFAULTS: Readonly<VaseSettings>;
export const LIMITS: Readonly<Partial<Record<VaseNumberKey, [number, number]>>>;
export const PROFILES: Readonly<Record<string, { label: string; points: number[][] }>>;
export const SECTIONS: Readonly<Record<string, string>>;
export const SECTIONS2: Readonly<Record<string, string>>;
export const WAVE_STYLES: Readonly<Record<string, string>>;
export const RIB_SHAPES: Readonly<Record<string, string>>;
export const EFFECTS: Readonly<Record<string, string>>;
export const INNER_SHAPES: Readonly<Record<string, string>>;
export const EDGE_STYLES: Readonly<Record<string, string>>;
export const SECTION_OUTSIDE: Readonly<Record<string, string>>;
export const TWIST_MODES: Readonly<Record<string, string>>;
export const TWIST_ALONG: Readonly<Record<string, string>>;
export const QUALITY_LABELS: Readonly<Record<string, string>>;
export const SYMMETRIES: Readonly<Record<string, string>>;
export const CUTOUTS: Readonly<Record<string, string>>;
export const CUTOUT_EDGES: Readonly<Record<string, string>>;
export const REINFORCE: Readonly<Record<string, string>>;
export const LAMPS: Readonly<Record<string, string>>;
/** What the vase is for: a vase, a plant pot or a lampshade. */
export const PURPOSES: Readonly<Record<string, string>>;
export const LAMP_SOCKETS: Readonly<Record<string, string>>;
/** The forms of the base a lampshade stands on, and what gives the light in it. */
export const LAMP_BASES: Readonly<Record<string, string>>;
export const LAMP_BASE_LIGHTS: Readonly<Record<string, string>>;
/** The bulbs a lampshade can be checked against. */
export const LAMP_BULBS: Readonly<Record<string, string>>;
export const LID_MODES: Readonly<Record<string, string>>;
/** A dish's forms, what holds a docked bowl, and how a pot hangs on the wall. */
export const SAUCER_FORMS: Readonly<Record<string, string>>;
export const SAUCER_HOLDS: Readonly<Record<string, string>>;
export const WALL_MOUNTS: Readonly<Record<string, string>>;
export const PATTERNS: Readonly<Record<string, string>>;
/** One's own picture: row upon row, or once in the middle of the height range. */
export const PICTURE_FITS: Readonly<Record<string, string>>;
export const LEAF_SHAPES: Readonly<Record<string, string>>;
export const LEAF_LAYOUTS: Readonly<Record<string, string>>;
export const DRAW_PROFILE: ReadonlyArray<ReadonlyArray<number>>;
/** How the ends of the body shape "schirmEnden" get narrower. */
export const END_FORMS: Readonly<Record<string, string>>;
/** The control points of the body shape these (complete) settings have: drawn, a preset's, or worked out from the ends' measures. */
export function bodyProfilePoints(settings: VaseSettings): number[][];
/** Whether an effect is one of the relief pattern families (vase-patterns.mjs). */
export function isReliefPattern(effect: string): boolean;
/** Whether a pattern family comes from a picture (its roundness, joints and band width do not apply). */
export function isPicturePattern(effect: string): boolean;
/** The vase's profile as a function of the height share 0..1 (radius share 0..1). */
export function profileFunction(points: ReadonlyArray<ReadonlyArray<number | null>>): (x: number) => number;
/**
 * The vase's profile as cubic Hermite pieces: knots `xs` (height share), values `ys` (radius share), the slope at each
 * knot for the piece before it (`mL`) and after it (`mR`), and the curve itself (`at`).
 */
export function profileSpline(points: ReadonlyArray<ReadonlyArray<number | null>>): { xs: number[]; ys: number[]; mL: number[]; mR: number[]; at: (x: number) => number };
/** The vase's outer and inner wall as functions of the angle round the axis and the height (mm), z up. */
export type VaseShapeFunctions = {
  /** The completed settings. */
  p: VaseSettings;
  H: number;
  R: (z: number) => number;
  /** How far the cross-section is turned at a height, in radians. */
  turnedAt: (z: number) => number;
  section: { mean: number; min: number };
  outerAt: (theta: number, z: number) => number;
  innerAt: (theta: number, z: number) => number;
};
/** Where the bottom and everything that is cut into the vase sits; only what the editor reads is declared here. */
export type VaseLayout = {
  shape: VaseShapeFunctions;
  /** The lamp as it is built, "keine" where the body cannot be one. */
  lamp: string;
  foot: number;
  floor: number;
  slope: number;
  drains: unknown[];
  /** Why drain holes are left out, in German as the other notes (vaseNote translates them); also in `notes`. */
  drainNotes: string[];
  blind: unknown[];
  legs: unknown[];
  cutoutZone: unknown;
  notchZone: { z0: number; z1: number } | null;
  reinforce: unknown;
  teapot: unknown;
};
export function floorLayout(input?: unknown): VaseLayout;
/** The height share (%) up to which a relief leaves the neck smooth for the chosen lid, or null without such a lid. */
export function lidSafeZoneTo(input?: unknown): number | null;
/** The bottom in the slicer's vase mode, in mm. */
export const VASE_MODE_BOTTOM: number;
export const MATERIALS: Readonly<Record<string, { label: string; density: number }>>;
export const WATERTIGHT_MIN: number;

/** Completes and limits settings; unknown fields fall away. */
export function normalizeParams(input?: unknown): VaseSettings;

export type VaseMesh = {
  params: VaseSettings;
  /** Nine numbers per triangle, millimetres, z up, the vase standing on z = 0 around the z axis. */
  positions: Float32Array;
  triangleCount: number;
  indices: Uint32Array;
  vertices: Float64Array;
  size: { width: number; depth: number; height: number };
  flat: boolean;
  section: { starShaped: boolean; valid: boolean };
  notes: string[];
  /** The sizes the edges of the rim and of the bottom really got, in mm (0: straight). */
  edges: { rim: number; base: number };
  /** With a teapot lid: the whole vase's box, lid included (the body itself ends lower, at the cut). */
  extent: { min: number[]; max: number[] } | null;
  /** The photos in the wall as built, null without. */
  photo: ShadeField | null;
  layout: VaseLayout;
  /** With photos: how thick the wall is at an angle and a height, its own pattern included. */
  wallAt: ((theta: number, z: number) => number) | null;
};

/** The screw lid's thread: its pitch and how deep it is, in mm (the lid tool's screw lid takes the same, lidThread). */
export function threadSize(p: { threadPitch: number }): { pitch: number; depth: number };

/** `photos` builds a lampshade's wall from its photos (photoWall); without it they are left out. */
export function buildVase(input?: unknown, options?: { part?: 'body' | 'lid'; positions?: boolean; photos?: (layout: VaseLayout) => ShadeField | null }): VaseMesh;
export function vaseChecks(input?: unknown): string[];
export function describeVase(input?: unknown): { name: string; slug: string };
export function printVolume(input: unknown, positions: Float32Array): { mm3: number; mode: string };
export function printWeight(mm3: number, material?: string): { grams: number; meters: number; material: string };
