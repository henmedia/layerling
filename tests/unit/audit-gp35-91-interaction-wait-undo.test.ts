import { afterEach, describe, expect, it, vi } from "vitest";
import { partsLaidOver } from "@/lib/drawerRebuild";
import { projectShapesFingerprint } from "@/lib/editorHistory";
import { sceneShape } from "@/lib/shapeCatalog";
import { shapesBeforeDragWithStep } from "@/lib/dragCancelWithStep";
import type { WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

const shape = (id: string, x: number, extra: Partial<WorkplaneShape> = {}) =>
  sceneShape({ id, name: id, kind: "box", color: "#5f6b76", x, z: 0, elevation: 0, width: 20, depth: 20, height: 10, ...extra });

const interactionPiece = editorSource("const lidFollowStartRef = useRef", "const updateProjectWorkspaceSettings = useCallback");
const commitPiece = editorSource("const checkShapeCommitAllowed = useCallback(", "const commitPlateShapes = useCallback(");
const blendPiece = editorSource("const setBlendNow = useCallback(", "const gridfinityLabelRunsRef = useRef");

const piece = `${interactionPiece}
${commitPiece}
${blendPiece}`;

function createStage() {
  const blend = {
    ...shape("blend-1", 0),
    groupOperation: "blend" as const,
    blendRadius: 2,
    blendDetail: "medium" as const,
    groupedShapes: [shape("a", 0), shape("b", 10)],
  };
  const other = shape("other", 100);
  const initial = [blend, other];
  const rebuiltBlend = { ...blend, blendRadius: 5, name: "blend-rebuilt" };

  const shapesRef = { current: initial };
  const selectedIdsRef = { current: ["blend-1"] };
  const renderedSelectionRef = { current: ["blend-1"] };
  const notesRef = { current: [] as unknown[] };
  const renderedNotesRef = { current: [] as unknown[] };
  const pendingNoteValueRef = { current: null as { current: unknown[] } | null };
  const placementWorkplaneRef = { current: null };
  const projectInfoRef = { current: { projectId: "p1" } };
  const projectInteractionActiveRef = { current: false };
  const interactionHistoryStartRef = { current: "" };
  const interactionHistoryChangedRef = { current: false };
  const interactionHistoryTimerRef = { current: null as number | null };
  const interactionHistoryFlushRef = { current: () => undefined };
  const heldProjectSyncTimerRef = { current: null as number | null };
  const pendingProjectShapesRef = { current: null as WorkplaneShape[] | null };
  const historyViewStateRef = { current: null };
  const historyJumpRef = { current: 0 };
  const geometryAbortRef = { current: new AbortController() };
  const editorClosedRef = { current: false };
  const keyRunRef = { current: null };
  const mcpCommandsRunningRef = { current: 0 };
  const commitRefusalRef = { current: null as string | null };
  const openGroupsRef = { current: [] as unknown[] };
  const openGroupTransitionRef = { current: false };
  const notifyUnsavedSyncReadyRef = { current: () => undefined };
  const flushPendingNoteCommitRef = { current: () => undefined };
  const workspaceSettingsRef = { current: { units: "mm", accuracy: 1, inchFormat: "decimal" } };
  const historyRef = {
    current: [{ shapes: initial, selectedIds: ["blend-1"], notes: [], placementWorkplane: null, fingerprint: projectShapesFingerprint(initial) }],
  };
  const historyIndexRef = { current: 0 };
  const notices: string[] = [];

  let activeElement: unknown = null;
  let typing = false;
  const listeners = new Map<string, Set<() => void>>();
  const fakeWindow = {
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    addEventListener: (name: string, fn: () => void) => {
      let set = listeners.get(name);
      if (!set) listeners.set(name, set = new Set());
      set.add(fn);
    },
    removeEventListener: (name: string, fn: () => void) => {
      listeners.get(name)?.delete(fn);
    },
    dispatchEvent: (name: string) => {
      for (const fn of [...(listeners.get(name) ?? [])]) fn();
    },
  };

  let finishRebuild!: () => void;
  const rebuildGate = new Promise<void>((resolve) => { finishRebuild = resolve; });

  const appendHistoryEntry = (entry: { shapes: WorkplaneShape[]; selectedIds: string[]; notes: unknown[]; placementWorkplane: unknown; fingerprint: string }, replaceCurrent = false) => {
    const current = historyRef.current[historyIndexRef.current];
    if (!replaceCurrent && current && current.fingerprint === entry.fingerprint) return false;
    if (replaceCurrent) {
      historyRef.current[historyIndexRef.current] = entry;
      return true;
    }
    historyRef.current = [...historyRef.current.slice(0, historyIndexRef.current + 1), entry];
    historyIndexRef.current = historyRef.current.length - 1;
    return true;
  };

  const api = editorPiece<{
    updateProjectInteractionActive: (active: boolean) => void;
    cancelInteraction: () => void;
    setBlend: (id: string, options: { radius?: number }) => Promise<{ ok: boolean; message?: string }>;
  }>(
    piece,
    () => ({
      window: fakeWindow,
      document: { get activeElement() { return activeElement; } },
      isTypingTarget: () => typing,
      isNonTextControl: () => false,
      projectId: "p1",
      projectInteractionActive: false,
      setProjectInteractionActive: () => undefined,
      shapesRef,
      selectedIdsRef,
      renderedSelectionRef,
      notesRef,
      renderedNotesRef,
      pendingNoteValueRef,
      placementWorkplaneRef,
      projectInfoRef,
      projectInteractionActiveRef,
      interactionHistoryStartRef,
      interactionHistoryChangedRef,
      interactionHistoryTimerRef,
      interactionHistoryFlushRef,
      heldProjectSyncTimerRef,
      pendingProjectShapesRef,
      historyViewStateRef,
      historyJumpRef,
      geometryAbortRef,
      editorClosedRef,
      keyRunRef,
      mcpCommandsRunningRef,
      commitRefusalRef,
      openGroupsRef,
      openGroupTransitionRef,
      notifyUnsavedSyncReadyRef,
      flushPendingNoteCommitRef,
      workspaceSettingsRef,
      historyRef,
      historyIndexRef,
      setShapes: () => undefined,
      setSelectedIds: () => undefined,
      setNotes: () => undefined,
      setOpenGroupLevels: () => undefined,
      syncProjectShapes: () => undefined,
      setNotice: (msg: string) => notices.push(msg),
      t: (key: string) => key,
      dropVases: () => undefined,
      finishVases: () => false,
      useVasesSettledFirst: () => () => undefined,
      withPartsFollowing: (_a: WorkplaneShape[], b: WorkplaneShape[]) => b,
      isFollower: () => false,
      canonicalShapeList: (list: WorkplaneShape[]) => list,
      canonicalizeShape: (s: WorkplaneShape) => s,
      keepDefaultNames: (_prev: WorkplaneShape[], next: WorkplaneShape[]) => next,
      keepListFolders: (_prev: WorkplaneShape[], next: WorkplaneShape[]) => next,
      shapeLockBroken: () => null,
      displayShapeName: (s: WorkplaneShape) => s.name,
      trackOpenGroupLevels: (ids: unknown) => ids,
      levelsWithNewPaint: (levels: unknown) => levels,
      openGroupLevelsStillOpen: () => 0,
      measuredForView: <T,>(fn: () => T) => fn(),
      notesAfterShapeChange: (n: unknown[]) => n,
      shapesBeforeDragWithStep,
      continuesKeyRun: () => false,
      withHistoryPlateChange: <T,>(entry: T) => entry,
      projectSceneFingerprint: (s: WorkplaneShape[]) => projectShapesFingerprint(s),
      projectShapesFingerprint,
      editorHistoryEntry: (s: WorkplaneShape[], sel: string[], n: unknown[], wp: unknown) => ({
        shapes: s,
        selectedIds: sel,
        notes: n,
        placementWorkplane: wp,
        fingerprint: projectShapesFingerprint(s),
      }),
      appendHistoryEntry,
      bodyLocked: () => false,
      bodyLockRefusalMessage: () => "locked",
      blendStretch: () => 1,
      drawnBlendRadius: (s: WorkplaneShape) => s.blendRadius,
      restoreGroupedChildren: (s: WorkplaneShape) => s.groupedShapes ?? [],
      rebuildGroupFromParts: async () => {
        await rebuildGate;
        return { group: rebuiltBlend, failure: "" };
      },
      statusLength: (n: number) => `${n} mm`,
      partsLaidOver,
    }),
    "{ updateProjectInteractionActive, cancelInteraction, setBlend }",
  )();

  const dragMove = (id: string, x: number) => {
    interactionHistoryChangedRef.current = true;
    shapesRef.current = shapesRef.current.map((s) => (s.id === id ? { ...s, x } : s));
  };

  return {
    api,
    shapesRef,
    historyRef,
    fakeWindow,
    finishRebuild,
    dragMove,
    setNumberFieldFocus: (focused: boolean) => {
      activeElement = focused ? {} : null;
      typing = focused;
    },
    flushMicrotasks: async () => {
      for (let i = 0; i < 8; i += 1) await Promise.resolve();
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("Audit gp35-91: waitForInteractionEnd preserves drag Undo on blur and keeps committed async edit on Escape", () => {
  it("records the drag as its own Undo step before the async blend edit commits when window blurs mid-drag", async () => {
    vi.useFakeTimers();
    const s = createStage();
    const running = s.api.setBlend("blend-1", { radius: 5 });
    await s.flushMicrotasks();

    s.api.updateProjectInteractionActive(true);
    s.dragMove("other", 160);
    s.finishRebuild();
    await s.flushMicrotasks();

    // Still waiting for drag end.
    expect(s.historyRef.current).toHaveLength(1);

    // Window loses focus before pointerup: drag must get its own Undo step before blend commits.
    s.fakeWindow.dispatchEvent("blur");
    const result = await running;
    expect(result.ok).toBe(true);

    expect(s.historyRef.current).toHaveLength(3);
    expect(s.historyRef.current[1].shapes.find((x) => x.id === "other")?.x).toBe(160);
    expect(s.historyRef.current[1].shapes.find((x) => x.id === "blend-1")?.blendRadius).toBe(2);
    expect(s.historyRef.current[2].shapes.find((x) => x.id === "other")?.x).toBe(160);
    expect(s.historyRef.current[2].shapes.find((x) => x.id === "blend-1")?.blendRadius).toBe(5);
  });

  it("does not wipe out an async blend committed while a number field had focus when Escape cancels the interaction", async () => {
    vi.useFakeTimers();
    const s = createStage();
    const running = s.api.setBlend("blend-1", { radius: 5 });
    await s.flushMicrotasks();

    // Focus a number field (marks interaction active with nothing typed yet).
    s.setNumberFieldFocus(true);
    s.api.updateProjectInteractionActive(true);
    s.finishRebuild();
    const result = await running;
    expect(result.ok).toBe(true);
    expect(s.shapesRef.current.find((x) => x.id === "blend-1")?.blendRadius).toBe(5);

    // Pressing Escape while still in the field must NOT revert the committed blend back to radius 2.
    s.api.cancelInteraction();
    s.api.updateProjectInteractionActive(false);
    await vi.runAllTimersAsync();

    expect(s.shapesRef.current.find((x) => x.id === "blend-1")?.blendRadius).toBe(5);
  });
});
