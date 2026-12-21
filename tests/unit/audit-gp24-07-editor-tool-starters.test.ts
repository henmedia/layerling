import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = () => readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8").replace(/\r\n/g, "\n");

function sliceBetween(src: string, startAnchor: string, endAnchor: string): string {
  const start = src.indexOf(startAnchor);
  expect(start, `Missing start anchor: ${startAnchor}`).toBeGreaterThan(-1);
  const end = src.indexOf(endAnchor, start + startAnchor.length);
  expect(end, `Missing end anchor: ${endAnchor}`).toBeGreaterThan(start);
  return src.slice(start, end);
}

describe("Audit gp24-07: remaining tool starters and body/panel close guards in LayerlingEditor", () => {
  it("does not prematurely close shellTool before refusal checks in startEdgeModifier or busy moldTool in startLidTool", () => {
    const src = editorSource();

    const startEdge = sliceBetween(src, "const startEdgeModifier = useCallback(", '// The body is back after an "Edit"');
    // Must check refusal conditions before closing shellTool or alignFramePickMode.
    const edgeRefuseIdx = startEdge.indexOf("if (refuseBodyLockedSelection()) return;");
    expect(edgeRefuseIdx).toBeGreaterThan(-1);
    const beforeRefuse = startEdge.slice(0, edgeRefuseIdx);
    expect(beforeRefuse).not.toContain("setShellTool(null)");
    expect(beforeRefuse).not.toContain("setAlignFramePickMode(false)");
    expect(startEdge).toContain("anyBusyBodyPanel");
    expect(startEdge).toContain('closeConflictingTools("edgeModifier")');

    const startLid = sliceBetween(src, "const startLidTool = useCallback(", "const applyLidTool = useCallback(");
    expect(startLid).not.toContain("setMoldTool(null)");
    expect(startLid).toContain("anyBusyBodyPanel");
    expect(startLid).toContain('closeConflictingTools("lid")');
  });

  it("refuses busy panels and closes conflicting tools in all remaining body, panel, and mode starters", () => {
    const src = editorSource();

    const starters: Array<{ name: string; start: string; end: string; mustContain: string[]; mustNotContain?: string[] }> = [
      {
        name: "startShellTool",
        start: "const startShellTool = useCallback(",
        end: "const startOffsetTool = useCallback(",
        mustContain: ["anyBusyBodyPanel", 'closeConflictingTools("shell")'],
      },
      {
        name: "startOffsetTool",
        start: "const startOffsetTool = useCallback(",
        end: "const cutOutShape = useCallback(",
        mustContain: ["anyBusyBodyPanel", 'closeConflictingTools("shell")'],
      },
      {
        name: "startFlexiTool",
        start: "const startFlexiTool = useCallback(",
        end: "const applyFlexiTool = useCallback(",
        mustContain: ["anyBusyBodyPanel", 'closeConflictingTools("flexi")'],
      },
      {
        name: "startMoldTool",
        start: "const startMoldTool = useCallback(",
        end: "const applyMoldTool = useCallback(",
        mustContain: ["anyBusyBodyPanel", 'closeConflictingTools("mold")'],
      },
      {
        name: "startCableTool",
        start: "const startCableTool = useCallback(",
        end: "const pickCableEnd = useCallback(",
        mustContain: ["anyBusyBodyPanel", 'closeConflictingTools("cable")'],
      },
      {
        name: "startCookieCutterTool",
        start: "const startCookieCutterTool = useCallback(",
        end: "const applyCookieCutterTool = useCallback(",
        mustContain: ["anyBusyBodyPanel", 'closeConflictingTools("cookie")'],
      },
      {
        name: "openSplit",
        start: "const openSplit = useCallback(",
        end: "const toggleSplitMode = useCallback(",
        mustContain: ["anyBusyBodyPanel", 'closeConflictingTools("split")'],
        mustNotContain: ["setShellTool(null)"],
      },
      {
        name: "toggleAlignFrameToFace",
        start: "const toggleAlignFrameToFace = useCallback(",
        end: "const alignFrameOnFace = useCallback(",
        mustContain: ["anyBusyBodyPanel", 'closeConflictingTools("alignFrame")'],
        mustNotContain: ["setShellTool(null)"],
      },
      {
        name: "startSimplifyTool",
        start: "const startSimplifyTool = useCallback(",
        end: "const [makeExactBusy",
        mustContain: ["anyBusyBodyPanel", 'closeConflictingTools("simplify")'],
      },
      {
        name: "toggleArrayTool",
        start: "const toggleArrayTool = useCallback(",
        end: "const arrayPivotX =",
        mustContain: ["anyBusyBodyPanel", 'closeConflictingTools("array")'],
      },
      {
        name: "toggleScalePercentTool",
        start: "const toggleScalePercentTool = useCallback(",
        end: "const applyScalePercentTool = useCallback(",
        mustContain: ["anyBusyBodyPanel", 'closeConflictingTools("scalePercent")'],
      },
      {
        name: "toggleAlignMode",
        start: "const toggleAlignMode = useCallback(",
        end: "const chooseAlignAnchor = useCallback(",
        mustContain: ["anyBusyBodyPanel", 'closeConflictingTools("align")'],
      },
      {
        name: "toggleMirrorMode",
        start: "const toggleMirrorMode = useCallback(",
        end: "const chooseMirrorAnchor = useCallback(",
        mustContain: ["anyBusyBodyPanel", 'closeConflictingTools("mirror")'],
      },
      {
        name: "toggleRotationPivot",
        start: "const toggleRotationPivot = useCallback(",
        end: "const toggleArrayTool = useCallback(",
        mustContain: ["anyBusyBodyPanel", 'closeConflictingTools("pivot")'],
      },
    ];

    for (const entry of starters) {
      const body = sliceBetween(src, entry.start, entry.end);
      for (const token of entry.mustContain) {
        expect(body, `${entry.name} missing ${token}`).toContain(token);
      }
      for (const forbidden of entry.mustNotContain ?? []) {
        expect(body, `${entry.name} still contains ${forbidden}`).not.toContain(forbidden);
      }
    }
  });

  it("adds mutual-exclusion close guards to shell, flexi, mold, lid, cable, cookieCutter, simplify, array, and scalePercent panels", () => {
    const src = editorSource();

    const busyHelper = sliceBetween(src, "const anyBusyBodyPanel =", "const closeConflictingTools = useCallback(");
    for (const busy of [
      "shellTool?.busy",
      "lidTool?.busy",
      "moldTool?.busy",
      "flexiTool?.busy",
      "cableTool?.busy",
      "cookieCutterTool?.busy",
      "cutOutTool?.busy",
      "punchTool?.busy",
      "deleteFaceTool?.busy",
      "holePatternTool?.busy",
      "faceTool?.busy",
      "supportRibTool?.busy",
      "stencilBridgeTool?.busy",
      "threadInsertTool?.busy",
    ]) {
      expect(busyHelper, `anyBusyBodyPanel missing ${busy}`).toContain(busy);
    }

    const closeHelper = sliceBetween(src, "const closeConflictingTools = useCallback(", "const modifierAvailableEdgeIds");
    for (const setter of [
      "setShellTool(",
      "setLidTool(",
      "setMoldTool(",
      "setFlexiTool(",
      "setCookieCutterTool(",
      "setCableTool(",
      "setCutOutTool(",
      "setPunchTool(",
      "setDeleteFaceTool(",
      "setSimplifyToolId(null)",
      "setArrayTool(null)",
      "setScalePercentTool(null)",
      "setAlignMode(false)",
      "setMirrorMode(false)",
      "setPivotPickMode(false)",
      "setLayFlatPickMode(false)",
      "setAlignFramePickMode(false)",
      "setMateTool(null)",
      "setHolePatternTool(",
      "setFaceTool(",
      "setSupportRibTool(",
      "setStencilBridgeTool(",
      "setPaintTool(null)",
      "setThreadInsertTool(",
      "invalidateCadModifierSession()",
      "closeSplit()",
    ]) {
      expect(closeHelper, `closeConflictingTools missing ${setter}`).toContain(setter);
    }
    // Picking a pivot while Array is open must keep Array open (#638).
    expect(closeHelper).toContain('except !== "array" && except !== "pivot"');

    const guards: Array<{ name: string; start: string; end: string; mustCheck: string[]; mustNotCheck?: string[] }> = [
      {
        name: "flexiTool",
        start: "// The panel belongs to the bodies it was opened for; another selection or conflicting tool closes it.\n  useEffect(() => {\n    const otherToolOpen = Boolean(\n      layFlatPickMode || alignMode || mirrorMode || pivotPickMode || alignFramePickMode || arrayTool || scalePercentTool\n      || splitSession || edgeModifier || simplifyToolId || shellTool || lidTool || moldTool || cableTool || cookieCutterTool",
        end: "const exactLid = useCallback(",
        mustCheck: ["arrayTool", "scalePercentTool", "simplifyToolId", "edgeModifier", "splitSession", "shellTool", "lidTool", "moldTool", "cableTool", "cookieCutterTool"],
      },
      {
        name: "moldTool",
        start: "// The panel belongs to the bodies it was opened for; another selection or conflicting tool closes it.\n  useEffect(() => {\n    const otherToolOpen = Boolean(",
        end: "const searchCableChannel = useCallback(",
        mustCheck: ["lidTool", "moldTool", "shellTool", "arrayTool", "simplifyToolId", "edgeModifier", "splitSession"],
      },
      {
        name: "shellTool",
        start: "// A selected body locked (Ctrl+L, Ctrl+Shift+L, MCP), hidden or removed while the panel is open closes it as well",
        end: "const replaceRebuiltShape = useCallback(",
        mustCheck: ["arrayTool", "scalePercentTool", "simplifyToolId", "edgeModifier", "splitSession", "lidTool", "moldTool", "flexiTool", "cableTool", "cookieCutterTool"],
      },
      {
        name: "cableTool",
        start: "// The panel belongs to the one body it was opened for; another selection or conflicting tool closes it.",
        end: "const cableErrorMessage =",
        mustCheck: ["arrayTool", "scalePercentTool", "simplifyToolId", "edgeModifier", "splitSession", "shellTool", "lidTool", "moldTool", "flexiTool", "cookieCutterTool"],
      },
      {
        name: "cookieCutterTool",
        start: "// The panel belongs to the bodies it was opened for; another selection or conflicting tool closes it.\n  useEffect(() => {\n    const otherToolOpen = Boolean(\n      layFlatPickMode || alignMode || mirrorMode || pivotPickMode || alignFramePickMode || arrayTool || scalePercentTool\n      || splitSession || edgeModifier || simplifyToolId || shellTool || flexiTool || lidTool || moldTool || cableTool",
        end: "const refuseOpenGroupStep = useCallback(",
        mustCheck: ["arrayTool", "scalePercentTool", "simplifyToolId", "edgeModifier", "splitSession", "shellTool", "lidTool", "moldTool", "flexiTool", "cableTool"],
      },
      {
        name: "simplifyToolId",
        start: "// The panel belongs to one body; with another selection or conflicting tool it has nothing to show and goes.",
        end: "const applyCustomFontToSelection = useCallback(",
        mustCheck: ["arrayTool", "scalePercentTool", "edgeModifier", "splitSession", "shellTool", "lidTool", "moldTool", "flexiTool", "cableTool", "cookieCutterTool"],
      },
      {
        name: "arrayTool and scalePercentTool",
        start: "// A pattern belongs to the selection it was opened for, and so does scaling by percent.",
        end: "const toggleArrayTool = useCallback(",
        mustCheck: ["edgeModifier", "splitSession", "simplifyToolId", "shellTool", "lidTool", "moldTool", "flexiTool", "cableTool", "cookieCutterTool"],
      },
    ];

    for (const guard of guards) {
      const body = sliceBetween(src, guard.start, guard.end);
      for (const tool of guard.mustCheck) {
        expect(body, `${guard.name} guard missing ${tool}`).toContain(tool);
      }
    }
  });
});
