import { mcpCheckEnum } from "@/lib/layerlingMcpProtocol";
import {
  LID_CLICK_BUMPS_ON, LID_CORNER_SCREW_FASTENERS, LID_CORNER_SCREW_HEADS, LID_CORNER_SCREW_SIZES, LID_HANDLES, LID_HINGE_SIDES,
  LID_HINGE_STYLES, LID_LABEL_SIDES, LID_LATCH_STYLES, LID_SLIDE_STOP_BUMPS, LID_THREAD_STANDARDS, LID_TOP_EDGES,
} from "@/lib/lidTool";

const WORDS: Record<string, readonly string[]> = {
  cornerScrewSize: LID_CORNER_SCREW_SIZES,
  cornerScrewFastener: LID_CORNER_SCREW_FASTENERS,
  cornerScrewHead: LID_CORNER_SCREW_HEADS,
  hingeSide: LID_HINGE_SIDES,
  hingeStyle: LID_HINGE_STYLES,
  clickBumpsOn: LID_CLICK_BUMPS_ON,
  slideStopBumps: LID_SLIDE_STOP_BUMPS,
  labelSide: LID_LABEL_SIDES,
  handle: LID_HANDLES,
  topEdge: LID_TOP_EDGES,
  slideSide: LID_HINGE_SIDES,
};

/**
 * Refuses a word make_lid does not know instead of making another lid than the one asked for: a slideSide of "north" gave
 * a lid sliding in from the front, a latchStyle of "clasp" the plain clips, and the answer said done (audit gp34-77).
 * Spellings the options are read in stay: capitals, and a thread standard with a space or a dash.
 */
export function mcpCheckLidWords(params: Record<string, unknown>) {
  for (const [name, allowed] of Object.entries(WORDS)) {
    if (params[name] !== "") mcpCheckEnum(params[name], allowed, name, { caseInsensitive: true });
  }
  // Read as it is written, so capitals would be lost.
  if (params.latchStyle !== "") mcpCheckEnum(typeof params.latchStyle === "string" ? params.latchStyle.trim() : params.latchStyle, LID_LATCH_STYLES, "latchStyle");
  const { threadStandard } = params;
  if (threadStandard !== "") mcpCheckEnum(typeof threadStandard === "string" ? threadStandard.replace(/[\s_-]+/g, "") : threadStandard, LID_THREAD_STANDARDS, "threadStandard", { caseInsensitive: true });
}
