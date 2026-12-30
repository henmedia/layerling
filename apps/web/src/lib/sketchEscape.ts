import type { SketchTool } from "@/components/SketchWorkspace";
import { isChainDrawingTool } from "@/lib/sketchPointerControls";
import type { SketchProfile } from "@/types/layerling";

/**
 * What Esc does in the sketch: a line being drawn ends first and its tool stays in hand, for the
 * next line (Discussion #3190). Then, as in 3D, the drawing tool goes down and Select takes its
 * place; only with Select in hand does the key clear the selection (#664).
 */
export function sketchEscapeAction(tool: SketchTool, lineOpen: boolean): "endLine" | "selectTool" | "clearSelection" {
  if (lineOpen && isChainDrawingTool(tool)) return "endLine";
  return tool === "select" ? "clearSelection" : "selectTool";
}

/**
 * When Escape ends a chain after only one lone point was placed (no segment connects to it),
 * returns the profile without that orphan point so a 1-point start is discarded instead of
 * leaving a stray dot behind. Returns null when the active point is locked or already part of a
 * drawn line/curve (at least two points) so the open chain stays intact.
 */
export function discardLoneActiveSketchPoint(profile: SketchProfile, activePointId: string | null): SketchProfile | null {
  if (!activePointId) return null;
  const active = profile.points.find((point) => point.id === activePointId);
  if (!active || active.locked) return null;
  if (profile.segments.some((segment) => segment.startId === activePointId || segment.endId === activePointId)) return null;
  return { ...profile, points: profile.points.filter((point) => point.id !== activePointId) };
}
