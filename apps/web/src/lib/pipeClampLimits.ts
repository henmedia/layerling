/** What pipeClampPlan.ts allows and starts with, in a file of its own: the start page checks saved settings with it (workplaneSettings.ts) and needs nothing else of pipeClampPlan.ts. */

export type PipeClampScrewSize = "M3" | "M4" | "M5" | "M6" | "M8";
export const PIPE_CLAMP_SCREW_SIZES: readonly PipeClampScrewSize[] = ["M3", "M4", "M5", "M6", "M8"];
export const MIN_PIPE_CLAMP_DIAMETER = 4;
export const MAX_PIPE_CLAMP_DIAMETER = 200;
export const MIN_PIPE_CLAMP_PLAY = 0;
export const MAX_PIPE_CLAMP_PLAY = 3;
export const MIN_PIPE_CLAMP_WALL = 1.2;
export const MAX_PIPE_CLAMP_WALL = 20;
/** Screws side by side along the pipe on a wide clamp (Discussion #2613). */
export const MIN_PIPE_CLAMP_SCREW_ROWS = 1;
export const MAX_PIPE_CLAMP_SCREW_ROWS = 8;
export const MIN_PIPE_CLAMP_GAP = 0.5;
export const MAX_PIPE_CLAMP_GAP = 20;
export const MAX_PIPE_CLAMP_EAR_LENGTH = 100;
export const MIN_PIPE_CLAMP_SPACER_THICKNESS = 1;
export const MAX_PIPE_CLAMP_SPACER_THICKNESS = 50;
export const MIN_PIPE_CLAMP_SLOT_WIDTH = 0.6;
export const MAX_PIPE_CLAMP_SLOT_WIDTH = 6;
/** Distance from one slot's centre to the next, along the bore, in mm. */
export const MIN_PIPE_CLAMP_SLOT_PITCH = 2;
export const MAX_PIPE_CLAMP_SLOT_PITCH = 30;
export const MIN_PIPE_CLAMP_SLOT_DEPTH = 0.4;
export const MAX_PIPE_CLAMP_SLOT_DEPTH = 19;

export function isPipeClampScrewSize(value: unknown): value is PipeClampScrewSize {
  return typeof value === "string" && (PIPE_CLAMP_SCREW_SIZES as readonly string[]).includes(value);
}
