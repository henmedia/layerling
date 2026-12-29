import type { SketchTool } from "@/components/SketchWorkspace";
import { isChainDrawingTool } from "@/lib/sketchPointerControls";

/**
 * What Esc does in the sketch: a line being drawn ends first and its tool stays in hand, for the
 * next line (Discussion #3190). Then, as in 3D, the drawing tool goes down and Select takes its
 * place; only with Select in hand does the key clear the selection (#664).
 */
export function sketchEscapeAction(tool: SketchTool, lineOpen: boolean): "endLine" | "selectTool" | "clearSelection" {
  if (lineOpen && isChainDrawingTool(tool)) return "endLine";
  return tool === "select" ? "clearSelection" : "selectTool";
}
