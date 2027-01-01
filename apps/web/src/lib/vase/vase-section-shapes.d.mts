// Types for vase-section-shapes.mjs: the cross-sections to start drawing from.
import type { VaseSettings } from "./vase-geometry.mjs";

type Drawing = Pick<VaseSettings, "drawSymmetry" | "drawPoints"> & { drawRepeat?: number };

/** The circle or polygon of the settings as points to drag; null for a wave or a drawn cross-section. */
export function sectionAsDrawn(settings: VaseSettings): Drawing | null;
/** The ready-made cross-sections: [name, settings]. */
export const SECTION_SHAPES: ReadonlyArray<readonly [string, Drawing]>;
/** Whether two drawn cross-sections have the same points. */
export function sameDrawing(a: Drawing, b: Drawing): boolean;
