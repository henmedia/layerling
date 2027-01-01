import { describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

const box = (id = "box-1"): WorkplaneShape => ({
  id,
  kind: "box",
  name: id,
  x: 0,
  z: 0,
  elevation: 0,
  width: 20,
  depth: 20,
  height: 20,
  size: 20,
  rotation: 0,
  color: "#336699",
});

type ToolState = { busy?: boolean; sourceId?: string; sourceIds?: string[]; mode?: string; kind?: string; targetIds?: string[] } | null;

function makeToolEnv(initial: {
  threadInsertTool?: ToolState;
  holePatternTool?: ToolState;
  faceTool?: ToolState;
  supportRibTool?: ToolState;
  stencilBridgeTool?: ToolState;
  shapes?: WorkplaneShape[];
}) {
  const shapes = initial.shapes ?? [box("box-1")];
  const state: Record<string, unknown> = {
    shellTool: null,
    lidTool: null,
    moldTool: null,
    flexiTool: null,
    jigsawTool: null,
    cableTool: null,
    cookieCutterTool: null,
    adapterTool: null,
    cutOutTool: null,
    punchTool: null,
    deleteFaceTool: null,
    simplifyToolId: null,
    arrayTool: null,
    scalePercentTool: null,
    scalePercentError: null,
    alignMode: false,
    alignAnchorId: null,
    alignPreview: null,
    mirrorMode: false,
    mirrorAnchorId: null,
    mirrorPreviewAxis: null,
    pivotPickMode: false,
    layFlatPickMode: false,
    alignFramePickMode: false,
    mateTool: null,
    holePatternTool: initial.holePatternTool ?? null,
    faceTool: initial.faceTool ?? null,
    supportRibTool: initial.supportRibTool ?? null,
    stencilBridgeTool: initial.stencilBridgeTool ?? null,
    paintTool: null,
    threadInsertTool: initial.threadInsertTool ?? null,
    splitSession: null,
    edgeStart: null,
    edgeModifier: null,
    workplaneMode: false,
    noteMode: false,
    cruiseAsset: null,
  };
  const applySetter = (key: string) => (next: unknown) => {
    state[key] = typeof next === "function" ? (next as (prev: unknown) => unknown)(state[key]) : next;
  };
  const notices: string[] = [];
  const refs = {
    edgeModifierRef: { current: null },
    holePatternPickRunRef: { current: 0 },
    faceToolPickRunRef: { current: 0 },
    supportRibPickRunRef: { current: 0 },
    threadInsertRunRef: { current: 0 },
    threadInsertTrianglesRef: { current: null },
    splitRunRef: { current: 0 },
    shapesRef: { current: shapes },
    holePatternSettingsRef: { current: { form: "round" } },
    paintSettingsRef: { current: { color: "#ff0000" } },
    paintColorChosenRef: { current: false },
  };
  const scope = () => ({
    ...state,
    ...refs,
    shapes,
    selectedIds: shapes.map((s) => s.id),
    selectedShapes: shapes,
    selectedShape: shapes[0] ?? null,
    hasSelection: shapes.length > 0,
    canSplitSelection: true,
    setShellTool: applySetter("shellTool"),
    setLidTool: applySetter("lidTool"),
    setMoldTool: applySetter("moldTool"),
    setFlexiTool: applySetter("flexiTool"),
    setJigsawTool: applySetter("jigsawTool"),
    setCookieCutterTool: applySetter("cookieCutterTool"),
    setAdapterTool: applySetter("adapterTool"),
    setCableTool: applySetter("cableTool"),
    setCutOutTool: applySetter("cutOutTool"),
    setPunchTool: applySetter("punchTool"),
    setDeleteFaceTool: applySetter("deleteFaceTool"),
    setSimplifyToolId: applySetter("simplifyToolId"),
    setArrayTool: applySetter("arrayTool"),
    setScalePercentTool: applySetter("scalePercentTool"),
    setScalePercentError: applySetter("scalePercentError"),
    setAlignMode: applySetter("alignMode"),
    setAlignAnchorId: applySetter("alignAnchorId"),
    setAlignPreview: applySetter("alignPreview"),
    setMirrorMode: applySetter("mirrorMode"),
    setMirrorAnchorId: applySetter("mirrorAnchorId"),
    setMirrorPreviewAxis: applySetter("mirrorPreviewAxis"),
    setPivotPickMode: applySetter("pivotPickMode"),
    setLayFlatPickMode: applySetter("layFlatPickMode"),
    setAlignFramePickMode: applySetter("alignFramePickMode"),
    setMateTool: applySetter("mateTool"),
    setHolePatternTool: applySetter("holePatternTool"),
    setFaceTool: applySetter("faceTool"),
    setSupportRibTool: applySetter("supportRibTool"),
    setStencilBridgeTool: applySetter("stencilBridgeTool"),
    setPaintTool: applySetter("paintTool"),
    setThreadInsertTool: applySetter("threadInsertTool"),
    setSplitSession: applySetter("splitSession"),
    setEdgeStart: applySetter("edgeStart"),
    setWorkplaneMode: applySetter("workplaneMode"),
    setNoteMode: applySetter("noteMode"),
    setCruiseAsset: applySetter("cruiseAsset"),
    closeSplit: vi.fn(() => { state.splitSession = null; }),
    cancelSplit: vi.fn(() => { state.splitSession = null; }),
    splitSessionWithMode: (s: unknown) => s,
    meshForShape: () => ({ vertices: [[0, 0, 0], [10, 10, 10]] }),
    placementWorkplaneRef: { current: { normal: { x: 0, y: 1, z: 0 } } },
    splitOrientationForNormal: () => ({ axis: "y", rotation: { x: 0, y: 0, z: 0 } }),
    NO_SPLIT_ROTATION: { x: 0, y: 0, z: 0 },
    modelSplitPlane: () => ({ axis: "y", rotation: { x: 0, y: 0, z: 0 }, position: 10, origin: [0, 10, 0] }),
    projectShapesFingerprint: () => "fp",
    splitConnectorStart: () => ({}),
    splitConnectorDefaults: () => ({}),
    getPrinterPlay: () => null,
    DEFAULT_STRETCH_LENGTH: 10,
    splitFitBedOf: () => ({ width: 200, depth: 200, height: 200 }),
    printerPresetById: () => null,
    workspaceSettingsRef: { current: { printer: "" } },
    SPLIT_FIT_MARGIN_DEFAULT: 2,
    shellRebuildEntry: () => null,
    DEFAULT_SHELL_SHELF_HEIGHT: 5,
    invalidateCadModifierSession: vi.fn(() => { state.edgeModifier = null; }),
    stopCruise: vi.fn(),
    closeThreadInsert: vi.fn(() => { state.threadInsertTool = null; }),
    closeOtherBodyTools: vi.fn(),
    refuseLockedSelection: () => false,
    refuseBodyLockedSelection: () => false,
    bodyLocked: () => false,
    isNonSolidShape: () => false,
    canPaintShape: () => true,
    toolTargetsGone: () => false,
    shellBody: (s: WorkplaneShape) => s,
    hasClosedShell: () => false,
    defaultShellSettings: () => ({ thickness: 2, openings: {}, edges: "sharp", openWall: false }),
    readPrintCheckSettings: () => ({ nozzle: 0.4 }),
    readSupportRibSettings: () => ({}),
    readStencilBridgeToolSettings: () => ({}),
    DEFAULT_FACE_TOOL: {},
    ALL_MATE_AXES: { x: true, y: true, z: true },
    shapeWidth: (s: WorkplaneShape) => s.width,
    shapeDepth: (s: WorkplaneShape) => s.depth,
    boundsForShapes: () => ({ minX: -10, maxX: 10, minY: 0, maxY: 20, minZ: -10, maxZ: 10 }),
    measuredForView: <T,>(fn: () => T) => fn(),
    readDeleteFaces: vi.fn(() => { state.deleteFaceTool = { shapeId: "box-1", busy: false }; }),
    setNotice: (msg: string) => notices.push(msg),
    t: (key: string) => key,
  });
  return { state, notices, refs, scope };
}

describe("Audit gp35-87: busy face/insert tools are guarded by busyBodyPanel and all tool starters", () => {
  it("refuses openSplit and startShellTool when threadInsertTool is busy instead of colliding or flashing shut", () => {
    const piece = `
${editorSource("const busyBodyPanel = Boolean(", "const modifierAvailableEdgeIds = useMemo(")}
${editorSource("const openSplit = useCallback(", "const toggleSplitMode = useCallback(")}
${editorSource("const startShellTool = useCallback(", "const startOffsetTool = useCallback(")}
`;
    const env = makeToolEnv({ threadInsertTool: { kind: "insert", sourceId: "box-1", busy: true } });
    const render = editorPiece<{ openSplit: (mode: string) => void; startShellTool: () => void }>(
      piece,
      env.scope,
      "{ openSplit, startShellTool }",
    );
    const { openSplit, startShellTool } = render();

    openSplit("split");
    expect(env.state.splitSession).toBeNull();
    expect(env.state.threadInsertTool).toEqual({ kind: "insert", sourceId: "box-1", busy: true });
    expect(env.notices).toContain("status.faceToolOtherTool");

    env.notices.length = 0;
    startShellTool();
    expect(env.state.shellTool).toBeNull();
    expect(env.state.threadInsertTool).toEqual({ kind: "insert", sourceId: "box-1", busy: true });
    expect(env.notices).toContain("status.faceToolOtherTool");
  });

  it("refuses startShellTool and preserves busy holePatternTool, faceTool, supportRibTool, and stencilBridgeTool across toggleAlignMode", () => {
    const piece = `
${editorSource("const busyBodyPanel = Boolean(", "const modifierAvailableEdgeIds = useMemo(")}
${editorSource("const toggleAlignMode = useCallback(", "const chooseAlignAnchor = useCallback(")}
${editorSource("const startShellTool = useCallback(", "const startOffsetTool = useCallback(")}
${editorSource("  // The tool belongs to the body it was started for, and gives way to the tools that pick faces or open panels of their own.\n  useEffect(() => {\n    if (!holePatternTool) return;", "  // A click still waiting when the pick step ends")}
${editorSource("  // Like the hole pattern, the tool belongs to the body it was started for and gives way to the other tools.\n  useEffect(() => {\n    if (!faceTool) return;", "  useEffect(() => {\n    if (!faceTool) faceToolPickAbortRef.current?.abort();")}
${editorSource("  // The tool belongs to the body it was started for and gives way to the other tools, as the face tool does.\n  useEffect(() => {\n    if (!supportRibTool) return;", "  useEffect(() => {\n    if (supportRibTool?.step !== \"pick\")")}
${editorSource("  // The tool belongs to the bodies it was started for and gives way to the other tools.\n  useEffect(() => {\n    if (!stencilBridgeTool) return;", "  // The worker reads the body's faces for picking;")}
`;
    for (const [key, busyValue] of [
      ["holePatternTool", { sourceId: "box-1", busy: true }],
      ["faceTool", { sourceId: "box-1", busy: true }],
      ["supportRibTool", { sourceId: "box-1", busy: true }],
      ["stencilBridgeTool", { sourceIds: ["box-1", "box-2"], busy: true }],
    ] as const) {
      const shapes = key === "stencilBridgeTool" ? [box("box-1"), box("box-2")] : [box("box-1")];
      const env = makeToolEnv({ [key]: busyValue, shapes });
      const render = editorPiece<{ startShellTool: () => void; toggleAlignMode: () => void }>(
        piece,
        env.scope,
        "{ startShellTool, toggleAlignMode }",
      );
      const { startShellTool, toggleAlignMode } = render();

      if (shapes.length === 1) {
        startShellTool();
        expect(env.state.shellTool, `${key} busy should block startShellTool`).toBeNull();
        expect(env.state[key], `${key} busy should stay open on startShellTool`).toEqual(busyValue);
        expect(env.notices).toContain("status.faceToolOtherTool");
      }

      // Align mode is an unblocked lightweight mode toggle; opening it must not kill the busy tool.
      if (shapes.length >= 2) {
        toggleAlignMode();
        render();
        expect(env.state.alignMode).toBe(true);
        expect(env.state[key], `${key} busy must survive toggleAlignMode`).toEqual(busyValue);
      }
    }
  });

  it("refuses manual starters (toggleMateFaces, startCutOutTool, toggleThreadInsert, toggleHolePattern, startDeleteFaceTool) instead of killing a busy tool", () => {
    const piece = `
${editorSource("const startCutOutTool = useCallback(", "const applyCutOutTool = useCallback(")}
${editorSource("const toggleMateFaces = useCallback(", "/** `prints` with the body `id`")}
${editorSource("const toggleThreadInsert = useCallback(", "// The purple mark:")}
${editorSource("const toggleHolePattern = useCallback(", "const pickHolePatternFace = useCallback(")}
${editorSource("const startDeleteFaceTool = useCallback(", "const toggleDeleteFace = useCallback(")}
`;
    // 1. Busy threadInsertTool must not be killed by toggleMateFaces, toggleHolePattern, startDeleteFaceTool, or startCutOutTool.
    const env1 = makeToolEnv({ threadInsertTool: { kind: "insert", sourceId: "box-1", busy: true }, shapes: [box("box-1")] });
    const run1 = editorPiece<{ toggleMateFaces: () => void; toggleHolePattern: () => void; startDeleteFaceTool: () => void }>(
      piece,
      env1.scope,
      "{ toggleMateFaces, toggleHolePattern, startDeleteFaceTool }",
    )();
    run1.toggleMateFaces();
    run1.toggleHolePattern();
    run1.startDeleteFaceTool();
    expect(env1.state.threadInsertTool).toEqual({ kind: "insert", sourceId: "box-1", busy: true });
    expect(env1.refs.threadInsertRunRef.current).toBe(0);
    expect(env1.state.mateTool).toBeNull();
    expect(env1.state.holePatternTool).toBeNull();
    expect(env1.state.deleteFaceTool).toBeNull();
    expect(env1.notices).toEqual(["status.faceToolOtherTool", "status.holePatternOtherTool", "status.faceToolOtherTool"]);

    // 2. Busy threadInsertTool with 2 shapes must not be killed by startCutOutTool.
    const env2 = makeToolEnv({ threadInsertTool: { kind: "insert", sourceId: "box-1", busy: true }, shapes: [box("box-1"), box("box-2")] });
    const run2 = editorPiece<{ startCutOutTool: () => void }>(piece, env2.scope, "{ startCutOutTool }")();
    run2.startCutOutTool();
    expect(env2.state.threadInsertTool).toEqual({ kind: "insert", sourceId: "box-1", busy: true });
    expect(env2.refs.threadInsertRunRef.current).toBe(0);
    expect(env2.state.cutOutTool).toBeNull();
    expect(env2.notices).toEqual(["status.faceToolOtherTool"]);

    // 3. Busy stencilBridgeTool must not be killed by toggleThreadInsert.
    const env3 = makeToolEnv({ stencilBridgeTool: { sourceIds: ["box-1"], busy: true }, shapes: [box("box-1")] });
    const run3 = editorPiece<{ toggleThreadInsert: () => void }>(piece, env3.scope, "{ toggleThreadInsert }")();
    run3.toggleThreadInsert();
    expect(env3.state.stencilBridgeTool).toEqual({ sourceIds: ["box-1"], busy: true });
    expect(env3.state.threadInsertTool).toBeNull();
    expect(env3.notices).toEqual(["threadInsert.status.otherTool"]);
  });

  it("checks every missing busy state across all 11 manual starters and busyBodyPanel", () => {
    const busyBlock = editorSource("const busyBodyPanel = Boolean(", "const closeConflictingTools = useCallback(");
    for (const flag of ["holePatternTool?.busy", "faceTool?.busy", "supportRibTool?.busy", "stencilBridgeTool?.busy", "threadInsertTool?.busy"]) {
      expect(busyBlock, `busyBodyPanel missing ${flag}`).toContain(flag);
    }

    const manualStarters: Array<[string, string, string, string[]]> = [
      ["startCutOutTool", "const startCutOutTool = useCallback(", "const applyCutOutTool = useCallback(", ["holePatternTool?.busy", "faceTool?.busy", "supportRibTool?.busy", "stencilBridgeTool?.busy", "threadInsertTool?.busy"]],
      ["startPunchTool", "const startPunchTool = useCallback(", "const applyPunchTool = useCallback(", ["holePatternTool?.busy", "faceTool?.busy", "supportRibTool?.busy", "stencilBridgeTool?.busy", "threadInsertTool?.busy"]],
      ["toggleLayFlat", "const toggleLayFlat = useCallback(", "const layFlatOnFace = useCallback(", ["holePatternTool?.busy", "faceTool?.busy", "supportRibTool?.busy", "stencilBridgeTool?.busy", "threadInsertTool?.busy"]],
      ["toggleMateFaces", "const toggleMateFaces = useCallback(", "/** `prints` with the body `id`", ["holePatternTool?.busy", "faceTool?.busy", "supportRibTool?.busy", "stencilBridgeTool?.busy", "threadInsertTool?.busy"]],
      ["toggleThreadInsert", "const toggleThreadInsert = useCallback(", "// The purple mark:", ["supportRibTool?.busy", "stencilBridgeTool?.busy"]],
      ["toggleHolePattern", "const toggleHolePattern = useCallback(", "const pickHolePatternFace = useCallback(", ["faceTool?.busy", "supportRibTool?.busy", "stencilBridgeTool?.busy", "threadInsertTool?.busy"]],
      ["togglePaint", "const togglePaint = useCallback(", "const changePaintSettings = useCallback(", ["holePatternTool?.busy", "faceTool?.busy", "supportRibTool?.busy", "stencilBridgeTool?.busy", "threadInsertTool?.busy"]],
      ["toggleFaceTool", "const toggleFaceTool = useCallback(", "const pickFaceToolFace = useCallback(", ["holePatternTool?.busy", "supportRibTool?.busy", "stencilBridgeTool?.busy", "threadInsertTool?.busy"]],
      ["toggleSupportRib", "const toggleSupportRib = useCallback(", "const pickSupportRibFace = useCallback(", ["holePatternTool?.busy", "faceTool?.busy", "stencilBridgeTool?.busy", "threadInsertTool?.busy"]],
      ["toggleStencilBridges", "const toggleStencilBridges = useCallback(", "const changeStencilBridgeSettings = useCallback(", ["holePatternTool?.busy", "faceTool?.busy", "supportRibTool?.busy", "threadInsertTool?.busy"]],
      ["startDeleteFaceTool", "const startDeleteFaceTool = useCallback(", "const toggleDeleteFace = useCallback(", ["holePatternTool?.busy", "faceTool?.busy", "supportRibTool?.busy", "stencilBridgeTool?.busy", "threadInsertTool?.busy"]],
    ];
    for (const [name, start, end, required] of manualStarters) {
      const body = editorSource(start, end);
      for (const flag of required) {
        expect(body, `${name} missing ${flag}`).toContain(flag);
      }
    }
  });
});
