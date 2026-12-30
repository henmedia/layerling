import type { SketchTool } from "@/components/SketchWorkspace";
import { isChainDrawingTool } from "@/lib/sketchPointerControls";
import { cloneSketchProfile } from "@/lib/sketchSmoothHandles";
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
 * When Escape ends a chain after only one brand-new lone point was placed by this chain start
 * (no segment connects to it, its id matches `freshStartPointId`, and removing it equals the
 * preceding history step), returns that profile so the 1-point step is taken back without leaving
 * a stray dot or overwriting an unrelated history entry. Returns null otherwise so an existing
 * lone point clicked to start a chain (or a chain of two or more points) stays untouched.
 */
export function discardLoneActiveSketchPoint(
  profile: SketchProfile,
  activePointId: string | null,
  freshStartPointId: string | null,
  previousHistoryEntry: SketchProfile | null,
): SketchProfile | null {
  if (!activePointId || activePointId !== freshStartPointId || !previousHistoryEntry) return null;
  const active = profile.points.find((point) => point.id === activePointId);
  if (!active || active.locked) return null;
  if (profile.segments.some((segment) => segment.startId === activePointId || segment.endId === activePointId)) return null;
  const cleaned: SketchProfile = { ...profile, points: profile.points.filter((point) => point.id !== activePointId) };
  if (JSON.stringify(cloneSketchProfile(cleaned)) !== JSON.stringify(cloneSketchProfile(previousHistoryEntry))) {
    return null;
  }
  return cleaned;
}
