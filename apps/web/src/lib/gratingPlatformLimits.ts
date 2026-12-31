/** What gratingPlatform.ts allows and starts with, in a file of its own: the start page checks saved settings with it (workplaneSettings.ts) and needs nothing else of gratingPlatform.ts. */

/** The N-scale landing of the discussion: 12 x 8 mm, a 0.8 mm frame, railings round it and a 4 mm opening in the middle of a short edge. */
export const GRATING_PLATFORM_DEFAULTS = {
  platformLength: 12,
  platformWidth: 8,
  platformThickness: 0.8,
  platformFrame: 0.8,
  platformGrating: "relief" as GratingPlatformGrating,
  platformBarsAlong: "length" as GratingPlatformBarsAlong,
  platformBar: 0.3,
  platformGap: 0.5,
  platformCrossBar: 0.2,
  platformCrossSpacing: 1.5,
  platformReliefDepth: 0.3,
  platformMinimum: 0.4,
  platformRailFront: true,
  platformRailBack: true,
  platformRailLeft: true,
  platformRailRight: true,
  platformRailHeight: 6.9,
  platformRailThickness: 0.4,
  platformPostSpacing: 6,
  platformMidrail: true,
  platformToePlate: true,
  platformToeHeight: 0.6,
  platformOpening: "left" as GratingPlatformOpening,
  platformOpeningWidth: 4,
  platformOpeningOffset: 2,
};

export type GratingPlatformGrating = "relief" | "open";
export type GratingPlatformBarsAlong = "length" | "width";
export type GratingPlatformEdge = "front" | "back" | "left" | "right";
export type GratingPlatformOpening = "none" | GratingPlatformEdge;
export const GRATING_PLATFORM_GRATINGS: readonly GratingPlatformGrating[] = ["relief", "open"];
export const GRATING_PLATFORM_BARS_ALONG: readonly GratingPlatformBarsAlong[] = ["length", "width"];
export const GRATING_PLATFORM_EDGES: readonly GratingPlatformEdge[] = ["front", "back", "left", "right"];
export const GRATING_PLATFORM_OPENINGS: readonly GratingPlatformOpening[] = ["none", ...GRATING_PLATFORM_EDGES];
type ChoiceKey = "platformGrating" | "platformBarsAlong" | "platformOpening";
export type GratingPlatformSwitchKey = "platformRailFront" | "platformRailBack" | "platformRailLeft" | "platformRailRight" | "platformMidrail" | "platformToePlate";
export type GratingPlatformNumberKey = Exclude<keyof typeof GRATING_PLATFORM_DEFAULTS, ChoiceKey | GratingPlatformSwitchKey>;

/** The setting names, in the order the panel shows them. */
export const GRATING_PLATFORM_KEYS = Object.keys(GRATING_PLATFORM_DEFAULTS) as (keyof typeof GRATING_PLATFORM_DEFAULTS)[];
export const GRATING_PLATFORM_SWITCHES: readonly GratingPlatformSwitchKey[] = ["platformRailFront", "platformRailBack", "platformRailLeft", "platformRailRight", "platformMidrail", "platformToePlate"];

/** What each number may be. The bars' and spacings' least values keep a large deck from turning into many thousand pieces. */
export const GRATING_PLATFORM_LIMITS: Record<GratingPlatformNumberKey, { min: number; max: number }> = {
  platformLength: { min: 1, max: 500 },
  platformWidth: { min: 1, max: 500 },
  platformThickness: { min: 0.1, max: 50 },
  platformFrame: { min: 0.1, max: 100 },
  platformBar: { min: 0.05, max: 20 },
  platformGap: { min: 0.05, max: 50 },
  platformCrossBar: { min: 0.05, max: 20 },
  platformCrossSpacing: { min: 0.2, max: 500 },
  platformReliefDepth: { min: 0.02, max: 50 },
  platformMinimum: { min: 0, max: 5 },
  platformRailHeight: { min: 0.5, max: 200 },
  platformRailThickness: { min: 0.05, max: 20 },
  platformPostSpacing: { min: 0.5, max: 500 },
  platformToeHeight: { min: 0.05, max: 50 },
  platformOpeningWidth: { min: 0.1, max: 500 },
  platformOpeningOffset: { min: 0, max: 500 },
};
