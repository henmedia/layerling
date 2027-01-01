/** What latticeTower.ts allows and starts with, in a file of its own: the start page checks saved settings with it (workplaneSettings.ts) and needs nothing else of latticeTower.ts. */

export type LatticeTowerPart = "section" | "top" | "basePlate" | "topPlate" | "wallBracket";
export type LatticeTowerPlan = "triangle" | "square";
export type LatticeTowerBracing = "rungs" | "cross" | "zigzag";
export const LATTICE_TOWER_PARTS: readonly LatticeTowerPart[] = ["section", "top", "basePlate", "topPlate", "wallBracket"];
export const LATTICE_TOWER_PLANS: readonly LatticeTowerPlan[] = ["triangle", "square"];
export const LATTICE_TOWER_BRACINGS: readonly LatticeTowerBracing[] = ["rungs", "cross", "zigzag"];

/** About a tenth of a common guyed tower: a section of 10 ft with legs a foot apart, thick enough to print standing. */
export const LATTICE_TOWER_DEFAULTS = {
  towerPart: "section" as LatticeTowerPart,
  towerPlan: "triangle" as LatticeTowerPlan,
  towerBracing: "rungs" as LatticeTowerBracing,
  towerFace: 30,
  /** The leg spacing at the top of a lattice that gets narrower towards it (Discussion #3259); 0 leaves it straight. */
  towerFaceTop: 0,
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
  towerReach: 40,
  towerBracketHeight: 6,
  /** The model scale, the number behind "1:" (Discussion #3259): the measures above are a tenth of the real tower. The geometry never reads it. */
  towerScale: 10,
  /** Legs, braces, pins and plates are never built thinner than this; 0 builds them as thin as they are set. */
  towerMinRod: 0,
};

export type LatticeTowerSettings = typeof LATTICE_TOWER_DEFAULTS;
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

/** What each number may be, in millimetres (the scale is a ratio). The low ends leave room for a full-size mast brought down to N. */
export const LATTICE_TOWER_LIMITS: Record<LatticeTowerNumberKey, { min: number; max: number }> = {
  towerFace: { min: 0.5, max: 500 },
  towerFaceTop: { min: 0, max: 500 },
  towerLeg: { min: 0.05, max: 100 },
  towerBrace: { min: 0.05, max: 50 },
  towerHeight: { min: 0.5, max: 1000 },
  towerBay: { min: 0.1, max: 1000 },
  towerEnd: { min: 0, max: 500 },
  towerTaper: { min: 0.1, max: 500 },
  towerPlate: { min: 0.05, max: 50 },
  towerMargin: { min: 0, max: 200 },
  towerBolt: { min: 0, max: 50 },
  towerPipe: { min: 0.05, max: 300 },
  towerPipeWall: { min: 0.05, max: 50 },
  towerPipeLength: { min: 0.1, max: 300 },
  towerPin: { min: 0, max: 80 },
  towerPinLength: { min: 0.05, max: 100 },
  towerPlay: { min: 0, max: 2 },
  towerReach: { min: 0.1, max: 1000 },
  towerBracketHeight: { min: 0.05, max: 200 },
  towerScale: { min: 1, max: 500 },
  towerMinRod: { min: 0, max: 10 },
};
