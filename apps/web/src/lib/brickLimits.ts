/** What brick.ts allows and starts with, in a file of its own: the start page checks saved settings with it (workplaneSettings.ts) and needs nothing else of brick.ts. */

export type BrickType = "block" | "slope" | "invertedSlope" | "ridge" | "round" | "cone" | "corner" | "pinHole" | "arch" | "window" | "door" | "fence" | "axle" | "pin" | "gear" | "wheel" | "hinge" | "axleHole" | "beam" | "crank" | "gutter" | "steps" | "figure" | "movingFigure" | "studHoles" | "undersideHole" | "looseStuds";
export type BrickStuds = "all" | "none" | "center";
export type BrickFixedScale = "normal" | "large" | "mini";
export type BrickScale = BrickFixedScale | "free";

/** All brick types accepted when reading saved designs (offered types plus legacy types). */
export const BRICK_ALL_TYPES: readonly BrickType[] = ["block", "slope", "invertedSlope", "ridge", "round", "cone", "corner", "pinHole", "arch", "window", "door", "fence", "axle", "pin", "gear", "wheel", "hinge", "axleHole", "beam", "crank", "gutter", "steps", "figure", "movingFigure", "studHoles", "undersideHole", "looseStuds"];
export const BRICK_STUDS: readonly BrickStuds[] = ["all", "none", "center"];
/** The scales with a measure of their own, which fit the bricks people have. */
export const BRICK_SCALES: readonly BrickFixedScale[] = ["normal", "large", "mini"];
/** Every scale a brick can have: the fixed ones, and "free" with the distance between studs in brickPitch. */
export const BRICK_SCALE_CHOICES: readonly BrickScale[] = [...BRICK_SCALES, "free"];

/** A brick of two by four studs, three plates high, hollow underneath: the one everybody knows. */
export const BRICK_DEFAULTS = {
  brickType: "block" as BrickType,
  brickLength: 4,
  brickWidth: 2,
  brickPlates: 3,
  brickStuds: "all" as BrickStuds,
  brickHollow: true,
  brickScale: "normal" as BrickScale,
  brickPlay: 0,
  brickArm: 1,
};

/**
 * `boreRotation` is the setting the other gears have as well (shaftBore.ts, Discussion #2891): how far a gear's cross hole
 * is turned about its axis, in degrees from +x towards +z. It is there only on a gear that has it turned, so every other
 * brick, and every one saved before, reads as it did. In the same way `brickPitch`, the distance between studs in mm, is
 * there only on a brick of the free scale.
 *
 * `brickPlayUnder` is a fit of its own for the underside (Discussion #1865): a printer can draw studs well at one fit and
 * the tubes and pins that grip the studs below at another. It is there only once someone sets it. Without it the
 * underside follows `brickPlay`, as in every brick saved before.
 *
 * `brickPlayPins` and `brickWall` came with the first test prints (Discussion #1865) and are there only once set, too:
 * the thin pins under a brick one stud wide can want another fit than the tubes, and follow the underside without one.
 * `brickWall` is how thick the walls round the hollow are. It is given in mm at the normal scale and grows with the
 * brick like every other measure, so one value suits bricks of all scales: 1.5 is 3 mm on a large brick.
 *
 * `brickPlayBore` is the fit of the round hole a stud sits in when a brick is set half a stud over: the one inside each
 * tube, and the one under a round part of a single stud (Discussion #1865). It is a hole, so the value is added to it. It
 * follows no other fit: without it the hole is as wide as a stud, as in every brick saved before.
 */
export type BrickSettings = typeof BRICK_DEFAULTS & { brickV2?: true; boreRotation?: number; brickPlayUnder?: number; brickPlayPins?: number; brickPlayBore?: number; brickWall?: number; brickPitch?: number };
export type BrickNumberKey = "brickLength" | "brickWidth" | "brickPlates" | "brickPlay" | "brickArm";

/** The setting names, in the order the panel shows them. */
export const BRICK_KEYS = Object.keys(BRICK_DEFAULTS) as (keyof BrickSettings)[];

/**
 * What each number may be. 48 studs is the largest baseplate there is (384 mm); the height goes to twelve bricks. The play
 * makes studs thinner and the holes wider (positive) or the other way round (negative), to suit a printer.
 */
export const BRICK_LIMITS: Record<BrickNumberKey, { min: number; max: number; whole: boolean }> = {
  brickLength: { min: 1, max: 48, whole: true },
  brickWidth: { min: 1, max: 48, whole: true },
  brickPlates: { min: 1, max: 36, whole: true },
  brickPlay: { min: -0.3, max: 0.5, whole: false },
  brickArm: { min: 1, max: 47, whole: true },
};
/** The distances between studs the free scale takes: from the mini scale's to twenty times the normal one. */
export const BRICK_PITCH_LIMITS = { min: 4, max: 160 } as const;
/**
 * How thick the walls round the hollow can be set, at the normal scale: from two lines of a 0.4 mm nozzle to 0.3 mm more
 * than BRICK_WALL_TOUCH, where they just touch the studs of the brick below. At the usual 1.2 mm there are 0.3 mm between.
 */
export const BRICK_WALL_LIMITS = { min: 0.8, max: 1.8 } as const;
