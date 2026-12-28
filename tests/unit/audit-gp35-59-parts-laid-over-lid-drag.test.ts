import { afterEach, describe, expect, it, vi } from "vitest";
import { partsLaidOver } from "@/lib/drawerRebuild";
import { projectShapesFingerprint } from "@/lib/editorHistory";
import { sceneShape } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

const shape = (id: string, x: number, extra: Partial<WorkplaneShape> = {}) =>
  sceneShape({ id, name: id, kind: "box", color: "#5f6b76", x, z: 0, elevation: 0, width: 20, depth: 20, height: 10, ...extra });

const interactionPiece = editorSource("const lidFollowStartRef = useRef", "const updateProjectWorkspaceSettings = useCallback");
const keepPiece = editorSource("const keepHollowing = useCallback(", "const keepHollowingRef = useRef(");

const piece = `${interactionPiece}
const commitShapes = (asked: WorkplaneShape[], nextSelection: string | string[] | null = []) => {
  dropPendingInteractionHistory();
  shapesRef.current = asked;
  setShapes(asked);
  const entry = editorHistoryEntry(asked, Array.isArray(nextSelection) ? nextSelection : nextSelection ? [nextSelection] : [], [], null);
  appendHistoryEntry(entry);
  return true;
};
${keepPiece}`;

function createStage() {
  const box = shape("box", 0);
  const lid = shape("lid", 40, { lidFor: { body: "box", options: {}, parts: ["pin"] } });
  const pin = shape("pin", 70, { z: 10, elevation: 0 });
  const insert = shape("insert", -40, { insertFor: { body: "box" } });
  const initial = [box, lid, pin, insert];
  const hollowedBox = { ...box, name: "box-hollowed" };
  const remadeLid = { ...lid, height: 4 };
  const remadePin = { ...pin, height: 6 };
  const remadeInsert = { ...insert, height: 8 };

  const shapesRef = { current: initial };
  const selectedIdsRef = { current: ["box"] };
  const notesRef = { current: [] };
  const placementWorkplaneRef = { current: null };
  const projectInfoRef = { current: { projectId: "p1" } };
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
  const shellPreviewBuiltRef = { current: null as { key: string; shape: WorkplaneShape } | null };
  const shellPreviewRunnerRef = {
    current: {
      request: async () => hollowedBox,
      hold: () => Promise.resolve(hollowedBox),
    },
  };

  const editorHistoryEntry = (shapes: WorkplaneShape[]) => ({
    shapes,
    fingerprint: projectShapesFingerprint(shapes),
  });
  const historyRef = { current: [editorHistoryEntry(initial)] };
  const historyIndexRef = { current: 0 };
  let projectInteractionActive = false;

  let resolveRemake!: (value: { shapes: WorkplaneShape[]; remade: number; failed: string | null; insert: "remade" | null; insertFailed: null }) => void;
  let remakeBefore: WorkplaneShape[] = [];
  const withPartsRemade = (list: WorkplaneShape[]) => {
    remakeBefore = list;
    return new Promise<{ shapes: WorkplaneShape[]; remade: number; failed: string | null; insert: "remade" | null; insertFailed: null }>((resolve) => {
      resolveRemake = resolve;
    });
  };
  const finishRemake = () => {
    resolveRemake({
      shapes: remakeBefore.map((s) => (s.id === "lid" ? remadeLid : s.id === "pin" ? remadePin : s.id === "insert" ? remadeInsert : s)),
      remade: 1,
      failed: null,
      insert: "remade",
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
  };

  const render = editorPiece<{
    updateProjectInteractionActive: (active: boolean) => void;
    keepHollowing: (target: WorkplaneShape, tool: Record<string, unknown>) => Promise<boolean>;
  }>(
    piece,
    () => ({
      window: fakeWindow,
      projectId: "p1",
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
      setShellTool: () => undefined,
      shellPreviewBuiltRef,
      shellPreviewRunnerRef,
      workspaceSettingsRef: { current: {} },
      setShapes: () => undefined,
      syncProjectShapes: () => undefined,
      setNotice: () => undefined,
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
      bodyLocked: () => false,
      shellPreviewKey: () => "k",
      shellPreviewGroup: () => "g",
      hollowedWithTool: async () => hollowedBox,
      shellToolErrorText: (error: unknown) => (error instanceof Error ? error.message : String(error)),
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
    }),
    "{ updateProjectInteractionActive, keepHollowing }",
  );

  const api = render();
  const dragMove = (id: string, patch: Partial<WorkplaneShape>) => {
    interactionHistoryChangedRef.current = true;
    shapesRef.current = shapesRef.current.map((s) => (s.id === id ? { ...s, ...patch } : s));
  };
  const flushMicrotasks = async () => {
    for (let i = 0; i < 6; i += 1) await Promise.resolve();
  };

  return { api, box, shapesRef, historyRef, dragMove, finishRemake, flushMicrotasks };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("audit gp35-59: dragged lid or loose part stays where it was dropped while hollowing waits", () => {
  it("keeps the dragged loose lid at its drop position when hollowing commits after pointerup", async () => {
    vi.useFakeTimers();
    const s = createStage();
    const tool = { thickness: 2, openings: "top", edges: "round", busy: false, error: null };
    const keeping = s.api.keepHollowing(s.box, tool);
    await s.flushMicrotasks();

    // User presses on the lid itself and drags it while the lid is being remade.
    s.api.updateProjectInteractionActive(true);
    s.dragMove("lid", { x: 140 });
    s.finishRemake();
    await s.flushMicrotasks();

    s.dragMove("lid", { x: 240, z: 35, elevation: 5 });
    s.api.updateProjectInteractionActive(false);
    expect(await keeping).toBe(true);
    await vi.runAllTimersAsync();

    expect(s.historyRef.current).toHaveLength(3);
    const finalLid = s.shapesRef.current.find((x) => x.id === "lid")!;
    expect(finalLid.x).toBe(240);
    expect(finalLid.z).toBe(35);
    expect(finalLid.elevation).toBe(5);
    expect(finalLid.height).toBe(4);
    expect(s.shapesRef.current.find((x) => x.id === "box")?.name).toBe("box-hollowed");
  });

  it("keeps a dragged loose part (pin) and loose insert at their drop positions", async () => {
    vi.useFakeTimers();
    const s = createStage();
    const tool = { thickness: 2, openings: "top", edges: "round", busy: false, error: null };
    const keeping = s.api.keepHollowing(s.box, tool);
    await s.flushMicrotasks();

    s.api.updateProjectInteractionActive(true);
    s.finishRemake();
    await s.flushMicrotasks();

    s.dragMove("pin", { x: 170, z: -20, elevation: 3 });
    s.dragMove("insert", { x: -120, z: 15 });
    s.api.updateProjectInteractionActive(false);
    expect(await keeping).toBe(true);
    await vi.runAllTimersAsync();

    const finalPin = s.shapesRef.current.find((x) => x.id === "pin")!;
    expect(finalPin.x).toBe(170);
    expect(finalPin.z).toBe(-20);
    expect(finalPin.elevation).toBe(3);
    expect(finalPin.height).toBe(6);

    const finalInsert = s.shapesRef.current.find((x) => x.id === "insert")!;
    expect(finalInsert.x).toBe(-120);
    expect(finalInsert.z).toBe(15);
    expect(finalInsert.height).toBe(8);
  });

  it("carries the drag offset over onto a remade part that also shifted during remake, while leaving unmoved parts identical", () => {
    const box = shape("box", 0);
    const lid = shape("lid", 40, { z: 10, elevation: 2 });
    const pin = shape("pin", 70, { z: 0, elevation: 0 });
    const hollowed = { ...box, name: "box-hollowed" };
    // Suppose remake shifted lid by +5 in x and updated height, and kept pin unmoved.
    const remadeLid = { ...lid, x: 45, height: 4 };
    const remadePin = { ...pin, height: 6 };

    const before = [box, lid, pin];
    const after = [hollowed, remadeLid, remadePin];
    const now = [box, { ...lid, x: 240, z: 30, elevation: 7 }, pin];

    const result = partsLaidOver(now, before, after);
    expect(result[0]).toBe(hollowed);
    expect(result[1]).toEqual({ ...remadeLid, x: 245, z: 30, elevation: 7 });
    expect(result[2]).toBe(remadePin);
  });
});
