/**
 * The commands layerling offers 3DxWare's button panel besides the command search's list: those of the view itself,
 * which the toolbar does not have. The views answer them; the connection is in `spaceMouseConnection.ts`.
 */

import type { ViewCubeFace } from "@/lib/viewCubeDrag";

/** The button banks: the 3D editor, and the sketch, which has commands of its own. */
export const NAVLIB_SET_EDITOR = "Default";
export const NAVLIB_SET_SKETCH = "Sketch";

export const NAVLIB_VIEW_FACES: readonly ViewCubeFace[] = ["front", "back", "left", "right", "top", "bottom"];

export type NavlibViewCommand = "view-fit" | "view-home" | "view-projection" | `view-${ViewCubeFace}`;

export function isNavlibViewCommand(id: string): id is NavlibViewCommand {
  return id === "view-fit" || id === "view-home" || id === "view-projection"
    || NAVLIB_VIEW_FACES.some((face) => id === `view-${face}`);
}

/** The view face a command turns to, or null for the others. */
export function navlibCommandFace(id: NavlibViewCommand): ViewCubeFace | null {
  const face = id.slice("view-".length);
  return (NAVLIB_VIEW_FACES as readonly string[]).includes(face) ? face as ViewCubeFace : null;
}

/** The view commands of a bank: the sketch has no projection and no sides. */
export function navlibViewCommands(sketch: boolean): NavlibViewCommand[] {
  return sketch ? ["view-fit", "view-home"] : ["view-fit", "view-home", "view-projection", ...NAVLIB_VIEW_FACES.map((face) => `view-${face}` as const)];
}
