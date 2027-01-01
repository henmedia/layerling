import { describe, expect, it, vi } from "vitest";
import { editorPiece, editorSource } from "./editorPiece";

type ThreadInsertState = {
  kind: "insert" | "magnet";
  sourceId: string;
  face: unknown;
  busy: boolean;
  made?: number;
} | null;

function makeToggleHarness(initial: ThreadInsertState) {
  const piece = editorSource("const toggleThreadInsert = useCallback(", "// The purple mark:");
  let tool: ThreadInsertState = initial;
  const notices: string[] = [];
  const closeThreadInsert = vi.fn(() => { tool = null; });
  const setThreadInsertTool = vi.fn((next: ThreadInsertState) => { tool = next; });

  const scope: Record<string, unknown> = {
    useCallback: (fn: unknown) => fn,
    threadInsertTool: tool,
    setThreadInsertTool,
    closeThreadInsert,
    setNotice: (msg: string) => notices.push(msg),
    t: (key: string) => key,
    refuseBodyLockedSelection: () => false,
    selectedShapes: [],
    isNonSolidShape: () => false,
    edgeModifier: null,
    holePatternTool: null,
    faceTool: null,
    shellTool: null,
    deleteFaceTool: null,
    splitSession: null,
    simplifyToolId: null,
    lidTool: null,
    moldTool: null,
    cookieCutterTool: null,
    adapterTool: null,
    cableTool: null,
    flexiTool: null,
    jigsawTool: null,
    cutOutTool: null,
    punchTool: null,
    supportRibTool: null,
    stencilBridgeTool: null,
    stopCruise: vi.fn(),
    setAlignMode: vi.fn(),
    setMirrorMode: vi.fn(),
    setLayFlatPickMode: vi.fn(),
    setAlignFramePickMode: vi.fn(),
    setMateTool: vi.fn(),
    setPivotPickMode: vi.fn(),
    setPaintTool: vi.fn(),
    supportRibPickRunRef: { current: 0 },
    setSupportRibTool: vi.fn(),
    setStencilBridgeTool: vi.fn(),
    setCableTool: vi.fn(),
    setLidTool: vi.fn(),
    setMoldTool: vi.fn(),
    setCookieCutterTool: vi.fn(),
    setAdapterTool: vi.fn(),
    setFlexiTool: vi.fn(),
    setJigsawTool: vi.fn(),
    setCutOutTool: vi.fn(),
    setPunchTool: vi.fn(),
    setArrayTool: vi.fn(),
    setScalePercentTool: vi.fn(),
    threadInsertRunRef: { current: 0 },
    threadInsertTrianglesRef: { current: null },
  };

  const run = editorPiece<{ toggleThreadInsert: (kind?: "insert" | "magnet") => void }>(piece, () => scope, "{ toggleThreadInsert }")();
  return {
    toggle: (kind?: "insert" | "magnet") => run.toggleThreadInsert(kind),
    getTool: () => tool,
    notices,
    closeThreadInsert,
  };
}

describe("Audit gp35-90: toggleThreadInsert refuses sibling switch while busy", () => {
  it("refuses switching from busy thread insert to magnet pocket (and vice versa) instead of cancelling", () => {
    const busyInsert = makeToggleHarness({ kind: "insert", sourceId: "box-1", face: null, busy: true });
    busyInsert.toggle("magnet");
    expect(busyInsert.closeThreadInsert).not.toHaveBeenCalled();
    expect(busyInsert.getTool()).toEqual({ kind: "insert", sourceId: "box-1", face: null, busy: true });
    expect(busyInsert.notices).toEqual(["threadInsert.status.otherTool"]);

    const busyMagnet = makeToggleHarness({ kind: "magnet", sourceId: "box-1", face: null, busy: true });
    busyMagnet.toggle("insert");
    expect(busyMagnet.closeThreadInsert).not.toHaveBeenCalled();
    expect(busyMagnet.getTool()).toEqual({ kind: "magnet", sourceId: "box-1", face: null, busy: true });
    expect(busyMagnet.notices).toEqual(["threadInsert.status.otherTool"]);
  });

  it("still switches when idle and still closes when clicking the same active kind", () => {
    const idleInsert = makeToggleHarness({ kind: "insert", sourceId: "box-1", face: null, busy: false });
    idleInsert.toggle("magnet");
    expect(idleInsert.closeThreadInsert).not.toHaveBeenCalled();
    expect(idleInsert.getTool()?.kind).toBe("magnet");

    const sameKind = makeToggleHarness({ kind: "insert", sourceId: "box-1", face: null, busy: true });
    sameKind.toggle("insert");
    expect(sameKind.closeThreadInsert).toHaveBeenCalledTimes(1);
    expect(sameKind.getTool()).toBeNull();
  });
});
