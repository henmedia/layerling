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
    expect(startEdge).toContain("if (!startOptions?.allowBusy && busyBodyPanel)");
    expect(startEdge).toContain('closeConflictingTools("edgeModifier")');

    // The #227 reopen effect must never refuse after a treatment has already been taken back or applied.
    const editEffect = sliceBetween(src, '// The body is back after an "Edit" (#227):', "const prepareCadModifierForMcp = useCallback(");
    expect(editEffect).toContain("startEdgeModifier(request.preset.kind, { allowBusy: true, looseParts: request.preset.looseParts, wallsSettled: true })");

    const startLid = sliceBetween(src, "const startLidTool = useCallback(", "const applyLidTool = useCallback(");
    expect(startLid).not.toContain("setMoldTool(null)");
    expect(startLid).toContain("busyBodyPanel");
    expect(startLid).toContain("busyBodyPanelRef.current");
    expect(startLid).toContain('closeConflictingTools("lid")');
  });

  it("refuses only busy body/deleteFace panels where needed and leaves pivot, align, and mirror unblocked", () => {
    const src = editorSource();

    const busyStarters: Array<{ name: string; start: string; end: string; mustContain: string[]; mustNotContain?: string[] }> = [
      {
        name: "startShellTool",
        start: "const startShellTool = useCallback(",
        end: "const startOffsetTool = useCallback(",
        mustContain: ["busyBodyPanel", 'closeConflictingTools("shell")'],
      },
      {
        name: "startOffsetTool",
        start: "const startOffsetTool = useCallback(",
        end: "const cutOutShape = useCallback(",
        mustContain: ["busyBodyPanel", 'closeConflictingTools("shell")'],
      },
      {
        name: "startFlexiTool",
        start: "const startFlexiTool = useCallback(",
        end: "const applyFlexiTool = useCallback(",
        mustContain: ["busyBodyPanel", 'closeConflictingTools("flexi")'],
      },
      {
        name: "startJigsawTool",
        start: "const startJigsawTool = useCallback(",
        end: "const applyJigsawTool = useCallback(",
        mustContain: ["busyBodyPanel", 'closeConflictingTools("jigsaw")'],
      },
      {
        name: "startMoldTool",
        start: "const startMoldTool = useCallback(",
        end: "const applyMoldTool = useCallback(",
        mustContain: ["busyBodyPanel", 'closeConflictingTools("mold")'],
      },
      {
        name: "startCableTool",
        start: "const startCableTool = useCallback(",
        end: "const pickCableEnd = useCallback(",
        mustContain: ["busyBodyPanel", "holePatternTool?.busy", "faceTool?.busy", "supportRibTool?.busy", 'closeConflictingTools("cable")'],
      },
      {
        name: "startCookieCutterTool",
        start: "const startCookieCutterTool = useCallback(",
        end: "const applyCookieCutterTool = useCallback(",
        mustContain: ["busyBodyPanel", 'closeConflictingTools("cookie")'],
      },
      {
        name: "startAdapterTool",
        start: "const startAdapterTool = useCallback(",
        end: "const applyAdapterTool = useCallback(",
        mustContain: ["busyBodyPanel", 'closeConflictingTools("adapter")'],
      },
      {
        name: "openSplit",
        start: "const openSplit = useCallback(",
        end: "const toggleSplitMode = useCallback(",
        mustContain: ["busyBodyPanel", 'closeConflictingTools("split")'],
        mustNotContain: ["setShellTool(null)"],
      },
      {
        name: "toggleAlignFrameToFace",
        start: "const toggleAlignFrameToFace = useCallback(",
        end: "const alignFrameOnFace = useCallback(",
        mustContain: ["busyBodyPanel", 'closeConflictingTools("alignFrame")'],
        mustNotContain: ["setShellTool(null)"],
      },
      {
        name: "startSimplifyTool",
        start: "const startSimplifyTool = useCallback(",
        end: "const [makeExactBusy",
        mustContain: ["busyBodyPanel", 'closeConflictingTools("simplify")'],
      },
      {
        name: "toggleArrayTool",
        start: "const toggleArrayTool = useCallback(",
        end: "const arrayPivotX =",
        mustContain: ["busyBodyPanel", 'closeConflictingTools("array")'],
      },
      {
        name: "toggleScalePercentTool",
        start: "const toggleScalePercentTool = useCallback(",
        end: "const applyScalePercentTool = useCallback(",
        mustContain: ["busyBodyPanel", 'closeConflictingTools("scalePercent")'],
      },
    ];

    for (const entry of busyStarters) {
      const body = sliceBetween(src, entry.start, entry.end);
      for (const token of entry.mustContain) {
        expect(body, `${entry.name} missing ${token}`).toContain(token);
      }
      for (const forbidden of entry.mustNotContain ?? []) {
        expect(body, `${entry.name} still contains ${forbidden}`).not.toContain(forbidden);
      }
    }

    // Lightweight mode toggles without an otherToolOpen self-close guard stay openable while body panels are busy.
    const unblockedModes: Array<{ name: string; start: string; end: string; closeArg: string }> = [
      {
        name: "toggleAlignMode",
        start: "const toggleAlignMode = useCallback(",
        end: "const chooseAlignAnchor = useCallback(",
        closeArg: 'closeConflictingTools("align")',
      },
      {
        name: "toggleMirrorMode",
        start: "const toggleMirrorMode = useCallback(",
        end: "const chooseMirrorAnchor = useCallback(",
        closeArg: 'closeConflictingTools("mirror")',
      },
      {
        name: "toggleRotationPivot",
        start: "const toggleRotationPivot = useCallback(",
        end: "const toggleArrayTool = useCallback(",
        closeArg: 'closeConflictingTools("pivot")',
      },
    ];

    for (const entry of unblockedModes) {
      const body = sliceBetween(src, entry.start, entry.end);
      expect(body, `${entry.name} missing ${entry.closeArg}`).toContain(entry.closeArg);
      expect(body, `${entry.name} should not refuse busyBodyPanel`).not.toContain("busyBodyPanel");
    }
  });

  it("checks busyBodyPanelRef before taking back treatments in editEdgeTreatment and closes conflicting tools on direct openers", () => {
    const src = editorSource();

    const editEdge = sliceBetween(src, "const editEdgeTreatment = useCallback(", "const sketchKeyRunRef = useRef");
    const restoreIdx = editEdge.indexOf("await restoreEdgeTreatmentInShape(");
    const commitIdx = editEdge.indexOf("if (!commitShapes(");
    expect(restoreIdx).toBeGreaterThan(-1);
    expect(commitIdx).toBeGreaterThan(restoreIdx);
    // Busy check both before async restore and again right before commitShapes (never after taking back the treatment).
    expect(editEdge.slice(0, restoreIdx)).toContain("if (busyBodyPanelRef.current)");
    expect(editEdge.slice(restoreIdx, commitIdx)).toContain("if (busyBodyPanelRef.current)");
    // Both shell and offset reopen branches must close conflicting tools so shellTool's guard does not shut it at once.
    const afterCommit = editEdge.slice(commitIdx);
    const shellBranch = sliceBetween(afterCommit, 'if (feature.kind === "shell") {', '} else if (feature.kind === "offset") {');
    const offsetBranch = sliceBetween(afterCommit, '} else if (feature.kind === "offset") {', '} else if (feature.kind !== "surfaceTexture") {');
    expect(shellBranch).toContain('closeConflictingTools("shell")');
    expect(offsetBranch).toContain('closeConflictingTools("shell")');

    // "Simplify now" in the large-mesh notice goes through openSimplifyFor, which checks busyBodyPanelRef and closes
    // conflicting tools first.
    expect(sliceBetween(src, 'label: t("status.largeMeshesSimplify")', "also: guide,")).toContain("run: () => openSimplifyFor(heaviest.id)");
    const simplifyNow = sliceBetween(src, "const openSimplifyFor = useCallback(", "}, [closeConflictingTools]);");
    expect(simplifyNow).toContain("if (busyBodyPanelRef.current)");
    expect(simplifyNow).toContain('closeConflictingTools("simplify")');
    expect(simplifyNow.indexOf('closeConflictingTools("simplify")')).toBeLessThan(simplifyNow.indexOf("setSimplifyToolId(id)"));
  });

  it("includes all busy body, deleteFace, and face-action panels in busyBodyPanel and guards all newly excluded panels", () => {
    const src = editorSource();

    const busyHelper = sliceBetween(src, "const busyBodyPanel =", "const closeConflictingTools = useCallback(");
    for (const busy of [
      "shellTool?.busy",
      "lidTool?.busy",
      "moldTool?.busy",
      "flexiTool?.busy",
      "jigsawTool?.busy",
      "cableTool?.busy",
      "cookieCutterTool?.busy",
      "adapterTool?.busy",
      "cutOutTool?.busy",
      "punchTool?.busy",
      "deleteFaceTool?.busy",
      "holePatternTool?.busy",
      "faceTool?.busy",
      "supportRibTool?.busy",
      "stencilBridgeTool?.busy",
      "threadInsertTool?.busy",
    ]) {
      expect(busyHelper, `busyBodyPanel missing ${busy}`).toContain(busy);
    }

    const closeHelper = sliceBetween(src, "const closeConflictingTools = useCallback(", "const modifierAvailableEdgeIds");
    for (const setter of [
      "setShellTool(",
      "setLidTool(",
      "setMoldTool(",
      "setFlexiTool(",
      "setJigsawTool(",
      "setCookieCutterTool(",
      "setAdapterTool(",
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
      "setHolePatternTool((current) =>",
      "setFaceTool((current) =>",
      "setSupportRibTool((current) =>",
      "setStencilBridgeTool((current) =>",
      "setPaintTool(null)",
      "setThreadInsertTool((current) =>",
      "invalidateCadModifierSession()",
      "closeSplit()",
    ]) {
      expect(closeHelper, `closeConflictingTools missing ${setter}`).toContain(setter);
    }
    // Picking a pivot while Array is open must keep Array open (#638).
    expect(closeHelper).toContain('except !== "array" && except !== "pivot"');

    const guards: Array<{ name: string; start: string; end: string; mustCheck: string[] }> = [
      {
        name: "flexiTool",
        start: "// The panel belongs to the bodies it was opened for; another selection or conflicting tool closes it.\n  useEffect(() => {\n    const otherToolOpen = Boolean(\n      layFlatPickMode || alignMode || mirrorMode || pivotPickMode || alignFramePickMode || arrayTool || scalePercentTool\n      || splitSession || edgeModifier || simplifyToolId || shellTool || lidTool || moldTool || cableTool || cookieCutterTool",
        end: "const exactLid = useCallback(",
        mustCheck: ["arrayTool", "scalePercentTool", "simplifyToolId", "edgeModifier", "splitSession", "shellTool", "lidTool", "moldTool", "cableTool", "cookieCutterTool", "adapterTool"],
      },
      {
        name: "jigsawTool",
        start: "// The panel belongs to the bodies it was opened for; another selection or conflicting tool closes it.\n  useEffect(() => {\n    const otherToolOpen = Boolean(\n      layFlatPickMode || alignMode || mirrorMode || pivotPickMode || alignFramePickMode || arrayTool || scalePercentTool\n      || splitSession || edgeModifier || simplifyToolId || shellTool || lidTool || moldTool || flexiTool || cableTool || cookieCutterTool",
        end: "const exactLid = useCallback(",
        mustCheck: ["arrayTool", "scalePercentTool", "simplifyToolId", "edgeModifier", "splitSession", "shellTool", "lidTool", "moldTool", "flexiTool", "cableTool", "cookieCutterTool", "adapterTool"],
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
        mustCheck: ["arrayTool", "scalePercentTool", "simplifyToolId", "edgeModifier", "splitSession", "lidTool", "moldTool", "flexiTool", "jigsawTool", "cableTool", "cookieCutterTool", "adapterTool"],
      },
      {
        name: "cableTool",
        start: "// The panel belongs to the one body it was opened for; another selection or conflicting tool closes it.",
        end: "const cableErrorMessage =",
        mustCheck: ["arrayTool", "scalePercentTool", "simplifyToolId", "edgeModifier", "splitSession", "shellTool", "lidTool", "moldTool", "flexiTool", "jigsawTool", "cookieCutterTool", "adapterTool"],
      },
      {
        name: "cookieCutterTool",
        start: "// The panel belongs to the bodies it was opened for; another selection or conflicting tool closes it.\n  useEffect(() => {\n    const otherToolOpen = Boolean(\n      layFlatPickMode || alignMode || mirrorMode || pivotPickMode || alignFramePickMode || arrayTool || scalePercentTool\n      || splitSession || edgeModifier || simplifyToolId || shellTool || flexiTool || jigsawTool || lidTool || moldTool || cableTool",
        end: "const refuseOpenGroupStep = useCallback(",
        mustCheck: ["arrayTool", "scalePercentTool", "simplifyToolId", "edgeModifier", "splitSession", "shellTool", "lidTool", "moldTool", "flexiTool", "jigsawTool", "cableTool"],
      },
      {
        name: "simplifyToolId",
        start: "// The panel belongs to one body; with another selection or conflicting tool it has nothing to show and goes.",
        end: "const applyCustomFontToSelection = useCallback(",
        mustCheck: ["arrayTool", "scalePercentTool", "edgeModifier", "splitSession", "shellTool", "lidTool", "moldTool", "flexiTool", "jigsawTool", "cableTool", "cookieCutterTool", "adapterTool"],
      },
      {
        name: "arrayTool and scalePercentTool",
        start: "// A pattern belongs to the selection it was opened for, and so does scaling by percent.",
        end: "const toggleArrayTool = useCallback(",
        mustCheck: ["edgeModifier", "splitSession", "simplifyToolId", "shellTool", "lidTool", "moldTool", "flexiTool", "jigsawTool", "cableTool", "cookieCutterTool", "adapterTool"],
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

describe("Audit gp24-07 review: a running thread insert survives other tools", () => {
  it("closeConflictingTools leaves a busy magnet pocket / thread insert open instead of dropping its result", () => {
    const block = sliceBetween(editorSource(), "const closeConflictingTools = useCallback(", "const modifierAvailableEdgeIds = useMemo(");
    expect(block).toContain("if (current?.busy) return current;");
    expect(block).not.toMatch(/threadInsertRunRef\.current \+= 1;\n\s*setThreadInsertTool\(null\);/);
  });
});
