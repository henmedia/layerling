import type { SketchTool } from "@/components/SketchWorkspace";

/**
 * The tool in hand after a point went into a line. Add or Remove Points stays, as it does after removing one, so
 * several points go in one after another (Discussion #2952). A double click comes from Select, which stays too.
 */
export function sketchToolAfterInsert(tool: SketchTool): SketchTool {
  return tool === "refine" ? tool : "select";
}
