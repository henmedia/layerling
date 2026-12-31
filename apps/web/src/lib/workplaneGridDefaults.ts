/** What workplaneGrid.ts allows and starts with, in a file of its own: the start page checks saved settings with it (workplaneSettings.ts) and needs nothing else of workplaneGrid.ts. */

export const DEFAULT_WORKPLANE_GRID_COLOR = "#c08a12";
/** The light theme's work-area background and workplane surface, which can be changed in the settings. */
export const DEFAULT_WORKPLANE_BACKGROUND = "#fbf8f0";
export const DEFAULT_WORKPLANE_SURFACE_COLOR = "#fdf4dd";
/** The sketch view's background and grid colour in the light theme, which can be changed in the settings. */
export const DEFAULT_SKETCH_BACKGROUND = "#fcfbf8";
export const DEFAULT_SKETCH_GRID_COLOR = "#d9822b";
/** The sketch's area under the grid in the light theme (#143). */
export const DEFAULT_SKETCH_PLATE_COLOR = "#f5f0e7";
/** Edge lines on every body, when switched on: black like in similar tools. */
export const DEFAULT_EDGE_LINE_COLOR = "#000000";
export const DEFAULT_IMPERIAL_GRID_BLOCK_PRESET = "1/4 in";
export const DEFAULT_METRIC_GRID_BLOCK_PRESET = "5 mm";
export const MM_PER_INCH = 25.4;

/** Millimetres of an inch grid preset such as "1/4 in", or null for anything else. */
export function inchGridPresetMm(preset: string): number | null {
  const match = /^(\d+)(?:\/(\d+))? in$/.exec(preset);
  if (!match) return null;
  const value = Number(match[1]) / (match[2] ? Number(match[2]) : 1);
  return Number.isFinite(value) && value > 0 ? value * MM_PER_INCH : null;
}

/** Where the main light stands by default: in front, to the right and above, as layerling always had it. */
export const DEFAULT_LIGHT_AZIMUTH = 43;
export const DEFAULT_LIGHT_ELEVATION = 52;
