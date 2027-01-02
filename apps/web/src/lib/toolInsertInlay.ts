import { MAX_TOOL_INSERT_TEST_THICKNESS, MIN_TOOL_INSERT_TEST_THICKNESS } from "@/lib/toolInsertTest";

/*
 * The coloured inlays of a tool insert (Discussion #2427): loose pieces in the pockets' own shape, a little smaller all
 * round, to print in another colour and lay on the pockets' floors, so a tool that is missing is seen at once. They lie
 * flat on the plate where their pockets lie in the insert. With a plate round them they lie in the openings of the
 * insert's thin test plate, as thick as it is, and the gap keeps them from sticking to it when all is printed in one go.
 */

export type ToolInsertInlay = {
  /** How thick the pieces are, in mm. */
  thickness: number;
  /** The room between a piece and its pocket's wall, in mm. */
  gap: number;
  /** The pockets that get one, as their places among the outline's rings; none stands for all of them. */
  pockets: readonly number[];
  /** Whether a thin plate with the pockets' openings comes round them. */
  plate: boolean;
};

export const MIN_TOOL_INSERT_INLAY_GAP = 0;
export const MAX_TOOL_INSERT_INLAY_GAP = 2;
/** A gap that lets a piece drop in and that a 0.4 mm nozzle still prints as a gap. */
export const TOOL_INSERT_INLAY_DEFAULTS: ToolInsertInlay = { thickness: 1, gap: 0.25, pockets: [], plate: false };

const within = (value: unknown, min: number, max: number, fallback: number) =>
  Math.round(Math.min(max, Math.max(min, typeof value === "number" && Number.isFinite(value) ? value : fallback)) * 100) / 100;

/** The inlays' settings as they are used: every value within its limits. */
export function normalizeToolInsertInlay(input: Partial<ToolInsertInlay> | null | undefined): ToolInsertInlay {
  return {
    thickness: within(input?.thickness, MIN_TOOL_INSERT_TEST_THICKNESS, MAX_TOOL_INSERT_TEST_THICKNESS, TOOL_INSERT_INLAY_DEFAULTS.thickness),
    gap: within(input?.gap, MIN_TOOL_INSERT_INLAY_GAP, MAX_TOOL_INSERT_INLAY_GAP, TOOL_INSERT_INLAY_DEFAULTS.gap),
    pockets: [...new Set((input?.pockets ?? []).filter((index) => Number.isInteger(index) && index >= 0))],
    plate: input?.plate === true,
  };
}

/**
 * The MCP tool's `inlays`: true for the defaults, or their settings, the pockets by their numbers as `order` has them.
 * What is out of range is refused with a sentence, not set right in silence.
 */
export function mcpToolInsertInlay(input: unknown, order: readonly number[]): ToolInsertInlay {
  if (input === true) return TOOL_INSERT_INLAY_DEFAULTS;
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("inlays must be true or an object with thickness, gap, pockets and plate");
  // A field sent as null counts as left out, as the tool's own do.
  const { thickness, gap, pockets, plate } = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== null)) as Record<string, unknown>;
  for (const [key, value, min, max] of [
    ["thickness", thickness, MIN_TOOL_INSERT_TEST_THICKNESS, MAX_TOOL_INSERT_TEST_THICKNESS],
    ["gap", gap, MIN_TOOL_INSERT_INLAY_GAP, MAX_TOOL_INSERT_INLAY_GAP],
  ] as const) {
    if (value !== undefined && !(typeof value === "number" && value >= min && value <= max)) throw new Error(`inlays.${key} must be ${min} to ${max}`);
  }
  if (pockets !== undefined && !(Array.isArray(pockets) && pockets.length > 0 && pockets.every((number) => Number.isInteger(number) && number >= 1 && number <= order.length))) {
    throw new Error(`inlays.pockets must be a list of pocket numbers, 1 to ${order.length}; leave it out for all of them`);
  }
  if (plate !== undefined && typeof plate !== "boolean") throw new Error("inlays.plate must be true or false");
  return normalizeToolInsertInlay({
    thickness: thickness as number | undefined,
    gap: gap as number | undefined,
    pockets: ((pockets ?? []) as number[]).map((number) => order[number - 1]),
    plate: plate as boolean | undefined,
  });
}
