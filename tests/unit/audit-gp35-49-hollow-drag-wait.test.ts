import { afterEach, describe, expect, it, vi } from "vitest";
import { partsLaidOver } from "@/lib/drawerRebuild";
import { projectShapesFingerprint } from "@/lib/editorHistory";
import { mcpReadSwitches, withMcpLimitNote } from "@/lib/mcpLimits";
import { sceneShape } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

const shape = (id: string, x: number, extra: Partial<WorkplaneShape> = {}) =>
  sceneShape({ id, name: id, kind: "box", color: "#5f6b76", x, z: 0, elevation: 0, width: 20, depth: 20, height: 10, ...extra });

const interactionPiece = editorSource("const lidFollowStartRef = useRef", "const updateProjectWorkspaceSettings = useCallback");
const keepPiece = editorSource("const keepHollowing = useCallback(", "const keepHollowingRef = useRef(");
const applyPiece = editorSource("const applyShellTool = useCallback(", "const shellPreviewKeyNow = useMemo(");
const hollowMcpPiece = editorSource('if (command.action === "hollow_object") {', 'if (command.action === "offset_object") {');

const piece = `${interactionPiece}
const commitShapes = (asked: WorkplaneShape[], nextSelection: string | string[] | null = []) => {
  dropPendingInteractionHistory();
  const dragStart = mcpCommandsRunningRef.current > 0 && projectInteractionActiveRef.current
    ? interactionCancelRef.current?.shapes ?? interactionStartShapesRef.current
    : null;
  const cancelShapes = dragStart ? asked : null;
  shapesRef.current = asked;
  setShapes(asked);
  const entry = editorHistoryEntry(asked, Array.isArray(nextSelection) ? nextSelection : nextSelection ? [nextSelection] : [], [], null);
  const changed = appendHistoryEntry(entry);
  if (cancelShapes) interactionCancelRef.current = { shapes: cancelShapes, step: changed ? historyRef.current[historyIndexRef.current] : interactionCancelRef.current?.step };
  return true;
};
${applyPiece}
${keepPiece}
const runHollowMcp = async (params: Record<string, unknown>) => {
  const command = { action: "hollow_object" };
  ${hollowMcpPiece}
};`;

function createStage(projectIdValue = "p1") {
  const box = shape("box", 0);
  const lid = shape("lid", 40, { lidFor: { body: "box", options: {}, parts: [] } });
  const other = shape("other", 100);
  const initial = [box, lid, other];
  const hollowedBox = { ...box, name: "box-hollowed" };
  const remadeLid = { ...lid, height: 4 };

  const shapesRef = { current: initial };
  const selectedIdsRef = { current: ["box"] };
  const notesRef = { current: [] };
  const placementWorkplaneRef = { current: null };
  const projectInfoRef = { current: { projectId: projectIdValue } };
  const projectInteractionActiveRef = { current: false };
  const interactionHistoryStartRef = { current: "" };
  const interactionHistoryChangedRef = { current: false };
  const interactionHistoryTimerRef = { current: null as number | null };
  const interactionHistoryFlushRef = { current: () => undefined };
  const heldProjectSyncTimerRef = { current: null as number | null };
  const pendingProjectShapesRef = { current: null };
  const historyViewStateRef = { current: null };
  const editorClosedRef = { current: false };
  const keyRunRef = { current: null };
  const mcpCommandsRunningRef = { current: 0 };
  const shellRunRef = { current: 1 };
  const shellPreviewBuiltRef = { current: null as { key: string; shape: WorkplaneShape } | null };
  const shellPreviewRunnerRef = {
    current: {
      request: async () => hollowedBox,
      hold: () => Promise.resolve(hollowedBox),
    },
  };
  const rehollowRef = { current: null };

  const editorHistoryEntry = (shapes: WorkplaneShape[]) => ({
    shapes,
    fingerprint: projectShapesFingerprint(shapes),
  });
  const historyRef = { current: [editorHistoryEntry(initial)] };
  const historyIndexRef = { current: 0 };
  const notices: string[] = [];
  let shellToolState: Record<string, unknown> | null = {
    thickness: 2,
    openings: "top",
    edges: "round",
    busy: false,
    error: null,
  };
  let projectId = projectIdValue;
  let projectInteractionActive = false;

  let resolveRemake!: (value: { shapes: WorkplaneShape[]; remade: number; failed: string | null; insert: null; insertFailed: null }) => void;
  let remakePromise: Promise<{ shapes: WorkplaneShape[]; remade: number; failed: string | null; insert: null; insertFailed: null }> | null = null;
  let remakeBefore: WorkplaneShape[] = [];

  const withPartsRemade = (list: WorkplaneShape[]) => {
    remakeBefore = list;
    remakePromise = new Promise((resolve) => {
      resolveRemake = resolve;
    });
    return remakePromise;
  };
  const finishRemake = () => {
    resolveRemake({
      shapes: remakeBefore.map((s) => (s.id === "lid" ? remadeLid : s)),
      remade: 1,
      failed: null,
      insert: null,
      insertFailed: null,
    });
  };

  const appendHistoryEntry = (entry: { shapes: WorkplaneShape[]; fingerprint: string }, replace = false) => {
    const base = historyRef.current.slice(0, historyIndexRef.current + (replace ? 0 : 1));
    if (!replace && base.at(-1)?.fingerprint === entry.fingerprint) return false;
    historyRef.current = [...base, entry];
    historyIndexRef.current = historyRef.current.length - 1;
    return true;
  };

  const listeners = new Map<string, Set<() => void>>();
  const fakeWindow = {
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    addEventListener: (event: string, fn: () => void) => {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(fn);
    },
    removeEventListener: (event: string, fn: () => void) => {
      listeners.get(event)?.delete(fn);
    },
    dispatchEvent: (event: string) => {
      for (const fn of [...(listeners.get(event) ?? [])]) fn();
    },
  };

  const render = editorPiece<{
    updateProjectInteractionActive: (active: boolean) => void;
    cancelInteraction: () => void;
    applyShellTool: () => void;
    keepHollowing: (target: WorkplaneShape, tool: Record<string, unknown>) => Promise<boolean>;
    runHollowMcp: (params: Record<string, unknown>) => Promise<unknown>;
  }>(
    piece,
    () => ({
      window: fakeWindow,
      projectId,
      projectInteractionActive,
      setProjectInteractionActive: (next: boolean | ((cur: boolean) => boolean)) => {
        projectInteractionActive = typeof next === "function" ? next(projectInteractionActive) : next;
      },
      shapesRef,
      selectedIdsRef,
      notesRef,
      placementWorkplaneRef,
      projectInfoRef,
      document: { activeElement: null },
      isTypingTarget: () => false,
      isNonTextControl: () => false,
      projectInteractionActiveRef,
      interactionHistoryStartRef,
      interactionHistoryChangedRef,
      interactionHistoryTimerRef,
      interactionHistoryFlushRef,
      heldProjectSyncTimerRef,
      pendingProjectShapesRef,
      historyViewStateRef,
      historyJumpRef: { current: 0 },
      sketchActiveRef: { current: false },
      geometryAbortRef: { current: null },
      editorClosedRef,
      keyRunRef,
      mcpCommandsRunningRef,
      historyRef,
      historyIndexRef,
      shellRunRef,
      shellCancelAbortRef: { current: null },
      droppedUnderHistory: () => false,
      shellTool: shellToolState,
      setShellTool: (next: unknown) => {
        shellToolState = typeof next === "function" ? (next as (cur: unknown) => Record<string, unknown> | null)(shellToolState) : next as Record<string, unknown> | null;
      },
      selectedShape: shapesRef.current[0],
      selectedShapes: [shapesRef.current[0]],
      shellBody: shapesRef.current[0],
      shellPreviewBuiltRef,
      shellPreviewRunnerRef,
      rehollowRef,
      workspaceSettingsRef: { current: {} },
      setShapes: () => undefined,
      syncProjectShapes: () => undefined,
      setNotice: (msg: string) => { notices.push(msg); },
      t: (key: string) => key,
      dropVases: () => undefined,
      finishVases: () => false,
      useVasesSettledFirst: () => () => undefined,
      withPartsFollowing: (_start: WorkplaneShape[], now: WorkplaneShape[]) => now,
      isFollower: () => false,
      projectSceneFingerprint: (shapes: WorkplaneShape[]) => projectShapesFingerprint(shapes),
      projectShapesFingerprint,
      editorHistoryEntry,
      appendHistoryEntry,
      refuseBodyLockedSelection: () => false,
      bodyLocked: () => false,
      isNonSolidShape: () => false,
      shellPreviewKey: () => "k",
      shellPreviewGroup: () => "g",
      hollowedWithTool: async () => hollowedBox,
      offsetShape: async () => ({ shape: hollowedBox, asMesh: false }),
      shellToolErrorText: (error: unknown) => (error instanceof Error ? error.message : String(error)),
      cadModifierUserErrorMessage: (raw: string) => raw,
      HollowCalledOff: class HollowCalledOff extends Error {},
      withPartsRemade,
      drawerRefusal: () => null,
      notesOnNewFrame: (notes: unknown) => notes,
      shellOpenSides: () => ["top"],
      statusLength: () => "2 mm",
      partsLaidOver,
      partsRemadeNote: (msg: string) => msg,
      hollowedAsMesh: () => false,
      outwardHollowNote: () => "",
      shellKeepsOriginal: () => false,
      findShape: (id: string) => shapesRef.current.find((s) => s.id === id) ?? null,
      mcpCheckFiniteNumbers: () => undefined,
      mcpReadSwitches,
      withMcpLimitNote,
      mcpHollowUsed: () => ({}),
      mcpCheckPositiveNumbers: () => undefined,
      mcpCheckEnum: () => undefined,
      mcpNumber: (_v: unknown, fallback: number) => fallback,
      MAX_SHELL_OUTWARD_WALL: 20,
      SHELL_SIDES: ["top", "bottom", "front", "back", "left", "right"],
      SHELL_INSERT_KNOB_KINDS: [],
      SHELL_RAIL_KINDS: [],
      SHELL_INSERT_FRONT_KINDS: [],
      shellOpeningsFor: () => "top",
      clampShellStackHeight: () => 0,
      normalizeShellGrid: () => null,
      normalizeShellDividers: () => null,
      normalizeShellStackFoot: () => null,
      normalizeShellOpenWall: () => null,
      DEFAULT_SHELL_OPEN_WALL: { cell: 10, web: 2, seed: 1, supportFree: false },
      DIVIDERS_WITH_GRID_MESSAGE: "",
      RAILS_NEED_SIDE_MESSAGE: "",
      shellDividerCount: () => 0,
      shellDrawerOffered: () => false,
      shellFloorApplies: () => true,
      normalizeShellFloor: () => null,
      lidsAllOnTop: () => false,
      lidGroupBody: () => null,
      shellRebuildEntry: () => null,
      shellShape: async () => hollowedBox,
      withOpenWall: async (_o: unknown, s: WorkplaneShape) => s,
      committedSummary: (s: WorkplaneShape) => ({ id: s.id }),
      clampShellRailSize: () => 0,
    }),
    "{ updateProjectInteractionActive, cancelInteraction, applyShellTool, keepHollowing, runHollowMcp }",
  );

  let api = render();
  const dragMove = (id: string, x: number) => {
    interactionHistoryChangedRef.current = true;
    shapesRef.current = shapesRef.current.map((s) => (s.id === id ? { ...s, x } : s));
  };
  const switchProject = (nextId: string) => {
    projectId = nextId;
    projectInfoRef.current = { projectId: nextId };
    api = render();
  };
  const flushMicrotasks = async () => {
    for (let i = 0; i < 6; i += 1) await Promise.resolve();
  };

  return {
    get api() { return api; },
    box,
    shapesRef,
    historyRef,
    historyIndexRef,
    shellToolState: () => shellToolState,
    notices,
    fakeWindow,
    mcpCommandsRunningRef,
    dragMove,
    finishRemake,
    switchProject,
    flushMicrotasks,
    render: () => { api = render(); },
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("audit gp35-49: hollowing with lid waits cleanly for a running drag (gp35-27 blocker 1)", () => {
  it("keeps drag and hollowing as two Undo steps when remake finishes after pointerup before finalize timer", async () => {
    vi.useFakeTimers();
    const s = createStage();
    const tool = { thickness: 2, openings: "top", edges: "round", busy: false, error: null };
    const keeping = s.api.keepHollowing(s.box, tool);
    await s.flushMicrotasks();

    s.api.updateProjectInteractionActive(true);
    s.dragMove("other", 200);
    // pointerup ended the drag, finalizeInteractionHistory is still pending on setTimeout(..., 0)
    s.api.updateProjectInteractionActive(false);

    s.finishRemake();
    expect(await keeping).toBe(true);
    await vi.runAllTimersAsync();

    // Step 0: initial, Step 1: drag B to 200, Step 2: hollowing with B at 200
    expect(s.historyRef.current).toHaveLength(3);
    expect(s.historyRef.current[1].shapes.find((x) => x.id === "other")?.x).toBe(200);
    expect(s.historyRef.current[1].shapes.find((x) => x.id === "box")?.name).toBe("box");
    expect(s.historyRef.current[2].shapes.find((x) => x.id === "other")?.x).toBe(200);
    expect(s.historyRef.current[2].shapes.find((x) => x.id === "box")?.name).toBe("box-hollowed");
  });

  it("waits when remake finishes mid-drag so B@end stays on 1 Undo and never jumps back to B@mid", async () => {
    vi.useFakeTimers();
    const s = createStage();
    const tool = { thickness: 2, openings: "top", edges: "round", busy: false, error: null };
    const keeping = s.api.keepHollowing(s.box, tool);
    await s.flushMicrotasks();

    s.api.updateProjectInteractionActive(true);
    s.dragMove("other", 150); // mid-drag
    s.finishRemake();
    await s.flushMicrotasks();

    // Must NOT have committed while drag is still active
    expect(s.historyRef.current).toHaveLength(1);

    s.dragMove("other", 240); // user continues dragging to final spot
    s.api.updateProjectInteractionActive(false);
    expect(await keeping).toBe(true);
    await vi.runAllTimersAsync();

    expect(s.historyRef.current).toHaveLength(3);
    expect(s.historyRef.current[1].shapes.find((x) => x.id === "other")?.x).toBe(240);
    expect(s.historyRef.current[2].shapes.find((x) => x.id === "other")?.x).toBe(240);
    expect(s.historyRef.current[2].shapes.find((x) => x.id === "box")?.name).toBe("box-hollowed");
  });

  it("ends the wait on Esc cancel so Esc cancels only B's drag and preserves the hollowing", async () => {
    vi.useFakeTimers();
    const s = createStage();
    const tool = { thickness: 2, openings: "top", edges: "round", busy: false, error: null };
    const keeping = s.api.keepHollowing(s.box, tool);
    await s.flushMicrotasks();

    s.api.updateProjectInteractionActive(true);
    s.dragMove("other", 180);
    s.finishRemake();
    await s.flushMicrotasks();

    // Esc cancels the drag (as WorkplaneViewport.cancelActiveDrag does)
    s.api.cancelInteraction();
    s.api.updateProjectInteractionActive(false);
    expect(await keeping).toBe(true);
    await vi.runAllTimersAsync();

    expect(s.shapesRef.current.find((x) => x.id === "other")?.x).toBe(100);
    expect(s.shapesRef.current.find((x) => x.id === "box")?.name).toBe("box-hollowed");
    expect(s.historyRef.current).toHaveLength(2);
  });

  it("ends the wait on window blur so applyShellTool never stays blocked", async () => {
    vi.useFakeTimers();
    const s = createStage();
    s.api.applyShellTool();
    await s.flushMicrotasks();

    s.api.updateProjectInteractionActive(true);
    s.dragMove("other", 160);
    s.finishRemake();
    await s.flushMicrotasks();

    expect(s.shellToolState()).not.toBeNull();
    s.fakeWindow.dispatchEvent("blur");
    await s.flushMicrotasks();

    expect(s.shellToolState()).toBeNull();
    expect(s.shapesRef.current.find((x) => x.id === "box")?.name).toBe("box-hollowed");
  });

  it("ends the wait when another design opens and re-checks the target without committing into the new design", async () => {
    vi.useFakeTimers();
    const s = createStage("p1");
    const tool = { thickness: 2, openings: "top", edges: "round", busy: false, error: null };
    const keeping = s.api.keepHollowing(s.box, tool);
    await s.flushMicrotasks();

    s.api.updateProjectInteractionActive(true);
    s.finishRemake();
    await s.flushMicrotasks();

    s.switchProject("p2");
    expect(await keeping).toBe(false);
    expect(s.historyRef.current).toHaveLength(1);
    expect(s.shapesRef.current.find((x) => x.id === "box")?.name).toBe("box");
  });

  it("re-checks target unchanged after the wait in applyShellTool, keepHollowing, and hollow_object", async () => {
    vi.useFakeTimers();
    const s = createStage();
    s.mcpCommandsRunningRef.current = 1;
    const mcpRun = s.api.runHollowMcp({ id: "box", thickness: 2 });
    await s.flushMicrotasks();

    s.api.updateProjectInteractionActive(true);
    s.finishRemake();
    await s.flushMicrotasks();

    // Target box itself is moved before drag ends!
    s.dragMove("box", 50);
    s.api.updateProjectInteractionActive(false);

    await expect(mcpRun).rejects.toThrow("changed while hollowing");
    expect(s.shapesRef.current.find((x) => x.id === "box")?.name).toBe("box");
    expect(s.shapesRef.current.find((x) => x.id === "box")?.x).toBe(50);
  });
});
