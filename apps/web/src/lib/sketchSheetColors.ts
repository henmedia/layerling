import { DEFAULT_SKETCH_BACKGROUND, DEFAULT_SKETCH_GRID_COLOR, DEFAULT_SKETCH_PLATE_COLOR } from "@/lib/workplaneGrid";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

type SheetColors = Pick<WorkplaneWorkspaceSettings, "sketchBackground" | "sketchPlateColor" | "sketchGridColor" | "sketchGridMajorColor">;

/**
 * The colours of the sketch's sheet picked in the settings, as style variables: for the sketch, and for the window a
 * vase is drawn in, which looks the same (Discussion #3091). They reach the light theme through these variables; the
 * stylesheet falls back to its own colours for what was not changed, and the dark themes ignore them.
 */
export function sketchSheetColors(workspace: SheetColors): Record<`--sketch-${string}`, string> {
  return {
    ...(workspace.sketchBackground !== DEFAULT_SKETCH_BACKGROUND ? { "--sketch-bg": workspace.sketchBackground } : {}),
    // The area under the grid, which had no setting of its own (#143).
    ...(workspace.sketchPlateColor && workspace.sketchPlateColor !== DEFAULT_SKETCH_PLATE_COLOR ? { "--sketch-plate": workspace.sketchPlateColor } : {}),
    ...(workspace.sketchGridColor !== DEFAULT_SKETCH_GRID_COLOR
      ? {
          "--sketch-grid-minor": `color-mix(in srgb, ${workspace.sketchGridColor} 46%, transparent)`,
          "--sketch-grid-major": `color-mix(in srgb, ${workspace.sketchGridColor} 68%, transparent)`,
          "--sketch-grid-axis": workspace.sketchGridColor,
        }
      : {}),
    // A colour of their own for the darker lines is drawn as chosen, not thinned like the one made from the grid colour.
    ...(workspace.sketchGridMajorColor ? { "--sketch-grid-major": workspace.sketchGridMajorColor } : {}),
  };
}
