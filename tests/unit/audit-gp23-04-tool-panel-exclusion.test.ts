import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = () => readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function sliceBetween(src: string, startAnchor: string, endAnchor: string): string {
  const start = src.indexOf(startAnchor);
  expect(start, `Missing start anchor: ${startAnchor}`).toBeGreaterThan(-1);
  const end = src.indexOf(endAnchor, start + startAnchor.length);
  expect(end, `Missing end anchor: ${endAnchor}`).toBeGreaterThan(start);
  return src.slice(start, end);
}

describe("Audit gp23-04: mutual exclusion for support rib, paint, thread insert, delete face, cut out, and offset", () => {
  it("closes conflicting tools and guards supportRibTool, paintTool, threadInsertTool, and deleteFaceTool", () => {
    const src = editorSource();

    const supportRibStarter = sliceBetween(src, "const toggleSupportRib = useCallback(", "const pickSupportRibFace = useCallback(");
    for (const token of ["setStencilBridgeTool(null)", "setPaintTool(null)", "setLidTool(", "setMoldTool(", "setCookieCutterTool(", "setAdapterTool(", "setFlexiTool(", "setJigsawTool(", "setCutOutTool(", "setPunchTool(", "lidTool?.busy"]) {
      expect(supportRibStarter).toContain(token);
    }
    expect(supportRibStarter).not.toContain("setCableTool(null)");
    const supportRibEffect = sliceBetween(src, "if (!supportRibTool) return;", "if (supportRibTool?.step !== \"pick\")");
    for (const tool of ["alignMode", "mirrorMode", "lidTool", "moldTool", "cookieCutterTool", "adapterTool", "cableTool", "flexiTool", "jigsawTool", "cutOutTool", "punchTool", "stencilBridgeTool", "paintTool", "threadInsertTool"]) {
      expect(supportRibEffect).toContain(tool);
    }

    const paintStarter = sliceBetween(src, "const togglePaint = useCallback(", "const changePaintSettings = useCallback(");
    for (const token of ["setStencilBridgeTool(null)", "setLidTool(", "setMoldTool(", "setCookieCutterTool(", "setAdapterTool(", "setFlexiTool(", "setJigsawTool(", "setCutOutTool(", "setPunchTool(", "lidTool?.busy"]) {
      expect(paintStarter).toContain(token);
    }
    const paintEffect = sliceBetween(src, "if (!paintTool) return;", "const paintPalette = useMemo(");
    for (const tool of ["alignMode", "mirrorMode", "lidTool", "moldTool", "cookieCutterTool", "adapterTool", "cableTool", "flexiTool", "jigsawTool", "cutOutTool", "punchTool", "stencilBridgeTool", "threadInsertTool"]) {
      expect(paintEffect).toContain(tool);
    }

    const threadStarter = sliceBetween(src, "const toggleThreadInsert = useCallback(", "const threadInsertCenter = useMemo(");
    for (const token of ["setAlignMode(false)", "setMirrorMode(false)", "setLidTool(", "setMoldTool(", "setCookieCutterTool(", "setAdapterTool(", "setFlexiTool(", "setJigsawTool(", "setCutOutTool(", "setPunchTool(", "lidTool?.busy"]) {
      expect(threadStarter).toContain(token);
    }
    expect(threadStarter).not.toContain("setCableTool(null)");
    const threadEffect = sliceBetween(src, "if (!threadInsertTool) return;", "const toggleHolePattern = useCallback(");
    for (const tool of ["mateTool", "layFlatPickMode", "alignMode", "mirrorMode", "lidTool", "moldTool", "cookieCutterTool", "adapterTool", "cableTool", "flexiTool", "jigsawTool", "cutOutTool", "punchTool", "shellTool", "splitSession", "edgeModifier", "simplifyToolId", "arrayTool", "scalePercentTool", "holePatternTool", "faceTool", "supportRibTool", "stencilBridgeTool", "paintTool", "deleteFaceTool"]) {
      expect(threadEffect).toContain(tool);
    }

    const deleteFaceStarter = sliceBetween(src, "const startDeleteFaceTool = useCallback(", "const toggleDeleteFace = useCallback(");
    // Must close simplifyToolId before opening, or deleteFaceTool's own effect shuts it at once.
    expect(deleteFaceStarter).toContain("setSimplifyToolId(null)");
    for (const token of ["setSupportRibTool(null)", "setStencilBridgeTool(null)", "setLidTool(", "setMoldTool(", "setCookieCutterTool(", "setAdapterTool(", "setFlexiTool(", "setJigsawTool(", "setCutOutTool(", "setPunchTool(", "lidTool?.busy", "shellTool?.busy"]) {
      expect(deleteFaceStarter).toContain(token);
    }
    const deleteFaceEffect = sliceBetween(src, "if (!deleteFaceTool || deleteFaceTool.busy) return;", "const current = shapes.find((shape) => shape.id === deleteFaceTool.shapeId);");
    for (const tool of ["alignMode", "mirrorMode", "lidTool", "moldTool", "cookieCutterTool", "adapterTool", "cableTool", "flexiTool", "jigsawTool", "cutOutTool", "punchTool", "supportRibTool", "stencilBridgeTool", "paintTool", "threadInsertTool"]) {
      expect(deleteFaceEffect).toContain(tool);
    }
  });

  it("keeps startOffsetTool and startCutOutTool mutually exclusive with other body and face tools", () => {
    const src = editorSource();

    const closeBody = sliceBetween(src, "const closeOtherBodyTools = useCallback(", "const startShellTool = useCallback(");
    expect(closeBody).toContain("setCutOutTool(");
    expect(closeBody).toContain("setPunchTool(");

    const startOffset = sliceBetween(src, "const startOffsetTool = useCallback(", "const cutOutShape = useCallback(");
    expect(startOffset).toContain('closeOtherBodyTools("shell")');

    const startCutOut = sliceBetween(src, "const startCutOutTool = useCallback(", "const applyCutOutTool = useCallback(");
    expect(startCutOut).toContain('closeOtherBodyTools("cutOut")');
    expect(startCutOut).toContain("setSimplifyToolId(null)");
    expect(startCutOut).toContain("punchTool?.busy");

    const cutOutEffect = sliceBetween(src, "const applyCutOutTool = useCallback(", "const punchShape = useCallback(");
    for (const tool of ["layFlatPickMode", "alignMode", "mirrorMode", "arrayTool", "splitSession", "lidTool", "moldTool", "flexiTool", "jigsawTool", "cookieCutterTool", "adapterTool", "shellTool", "punchTool"]) {
      expect(cutOutEffect).toContain(tool);
    }
  });
});
