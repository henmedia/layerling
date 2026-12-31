/** What cagedLadder.ts allows and starts with, in a file of its own: the start page checks saved settings with it (workplaneSettings.ts) and needs nothing else of cagedLadder.ts. */

/** The N-scale silo ladder of the discussion. */
export const CAGED_LADDER_DEFAULTS = {
  ladderWidth: 4.8,
  ladderRail: 0.65,
  ladderRung: 0.65,
  ladderRungSpacing: 3,
  ladderFirstRung: 3,
  ladderBrackets: 3,
  ladderBracketSetback: 1.5,
  ladderBracketThickness: 0.6,
  ladderBracketBottom: 3,
  ladderBracketTop: 3,
  ladderCage: true,
  ladderCageStart: 15,
  ladderCageEnd: 42,
  ladderCageWidth: 7,
  ladderCageDepth: 7,
  ladderHoopSpacing: 9,
  ladderHoopThickness: 0.5,
  ladderCageBars: 5,
  ladderBarThickness: 0.4,
} as const;

export type CagedLadderNumberKey = Exclude<keyof typeof CAGED_LADDER_DEFAULTS, "ladderCage">;

/** The setting names, in the order the panel shows them. */
export const CAGED_LADDER_KEYS = Object.keys(CAGED_LADDER_DEFAULTS) as (keyof typeof CAGED_LADDER_DEFAULTS)[];

/** What each number may be: counts are whole numbers. */
export const CAGED_LADDER_LIMITS: Record<CagedLadderNumberKey, { min: number; max: number; whole?: boolean }> = {
  ladderWidth: { min: 0.5, max: 200 },
  ladderRail: { min: 0.1, max: 20 },
  ladderRung: { min: 0.1, max: 20 },
  ladderRungSpacing: { min: 0.3, max: 200 },
  ladderFirstRung: { min: 0, max: 1000 },
  ladderBrackets: { min: 0, max: 30, whole: true },
  ladderBracketSetback: { min: 0, max: 100 },
  ladderBracketThickness: { min: 0.1, max: 20 },
  ladderBracketBottom: { min: 0, max: 1000 },
  ladderBracketTop: { min: 0, max: 1000 },
  ladderCageStart: { min: 0, max: 1000 },
  ladderCageEnd: { min: 0, max: 1000 },
  ladderCageWidth: { min: 0.5, max: 400 },
  ladderCageDepth: { min: 0.5, max: 400 },
  ladderHoopSpacing: { min: 0.3, max: 400 },
  ladderHoopThickness: { min: 0.1, max: 20 },
  ladderCageBars: { min: 0, max: 30, whole: true },
  ladderBarThickness: { min: 0.1, max: 20 },
};
