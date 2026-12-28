import { afterEach, describe, expect, it, vi } from "vitest";
import { partsLaidOver } from "@/lib/drawerRebuild";
import { projectShapesFingerprint } from "@/lib/editorHistory";
import { sceneShape } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

const shape = (id: string, x: number, extra: Partial<WorkplaneShape> = {}) =>
  sceneShape({ id, name: id, kind: "box", color: "#5f6b76", x, z: 0, elevation: 0, width: 20, depth: 20, height: 10, ...extra });

afterEach(() => {
  vi.useRealTimers();
});

describe("audit gp35-64 round 2: B3 keepHollowing, B4 drag wait on blend/holes, B5 fill/revolve survive unrelated Undo", () => {
  it("B3: keepHollowing survives Undo of another body and notifies when dropped in same design", async () => {
    const interactionPiece = editorSource("const lidFollowStartRef = useRef", "const updateProjectWorkspaceSettings = useCallback");
    const keepPiece = editorSource("const keepHollowing = useCallback(", "const keepHollowingRef = useRef(");
    const piece = `${interactionPiece}
const commitShapes = (asked: WorkplaneShape[], nextSelection: string | string[] | null = []) => {
  shapesRef.current = asked;
  commits.push({ shapes: asked, selection: nextSelection });
  return true;
};
${keepPiece}`;

    const runKeep = async (mutateDuringBuild: (env: {
      shapesRef: { current: WorkplaneShape[] };
      historyJumpRef: { current: number };
      historyViewStateRef: { current: unknown };
    }) => void) => {
      const box = shape("box", 0);
      const other = shape("other", 80);
      const hollowedBox = { ...box, name: "box-hollowed" };
      const shapesRef = { current: [box, other] };
      const selectedIdsRef = { current: ["other"] };
      const historyJumpRef = { current: 0 };
      const historyViewStateRef = { current: null as unknown };
      const notices: string[] = [];
      const commits: Array<{ shapes: WorkplaneShape[]; selection: unknown }> = [];
      let release!: () => void;
      const gate = new Promise<void>((r) => { release = r; });

      const api = editorPiece<{ keepHollowing: (target: WorkplaneShape, tool: Record<string, unknown>) => Promise<boolean> }>(
        piece,
        () => ({
          window: { setTimeout: globalThis.setTimeout.bind(globalThis), clearTimeout: globalThis.clearTimeout.bind(globalThis), addEventListener: () => undefined, removeEventListener: () => undefined },
          projectId: "p1",
          projectInteractionActive: false,
          setProjectInteractionActive: () => undefined,
          shapesRef,
          selectedIdsRef,
          notesRef: { current: [] },
          placementWorkplaneRef: { current: null },
          projectInfoRef: { current: { projectId: "p1" } },
          document: { activeElement: null },
          isTypingTarget: () => false,
          isNonTextControl: () => false,
          projectInteractionActiveRef: { current: false },
          interactionHistoryStartRef: { current: "" },
          interactionHistoryChangedRef: { current: false },
          interactionHistoryTimerRef: { current: null },
          interactionHistoryFlushRef: { current: () => undefined },
          heldProjectSyncTimerRef: { current: null },
          pendingProjectShapesRef: { current: null },
          historyViewStateRef,
          historyJumpRef,
          geometryAbortRef: { current: new AbortController() },
          editorClosedRef: { current: false },
          keyRunRef: { current: null },
          mcpCommandsRunningRef: { current: 0 },
          historyRef: { current: [] },
          historyIndexRef: { current: 0 },
          shellPreviewBuiltRef: { current: null },
          shellPreviewRunnerRef: { current: { hold: () => null } },
          rehollowRef: { current: null },
          workspaceSettingsRef: { current: {} },
          setShellTool: () => undefined,
          setShapes: () => undefined,
          syncProjectShapes: () => undefined,
          setNotice: (msg: string) => notices.push(msg),
          t: (k: string) => k,
          dropVases: () => undefined,
          finishVases: () => false,
          useVasesSettledFirst: () => () => undefined,
          withPartsFollowing: (_a: WorkplaneShape[], b: WorkplaneShape[]) => b,
          isFollower: () => false,
          projectSceneFingerprint: (s: WorkplaneShape[]) => projectShapesFingerprint(s),
          projectShapesFingerprint,
          editorHistoryEntry: (s: WorkplaneShape[]) => ({ shapes: s, fingerprint: projectShapesFingerprint(s) }),
          appendHistoryEntry: () => true,
          bodyLocked: () => false,
          shellPreviewKey: () => "k",
          shellPreviewGroup: () => "g",
          hollowedWithTool: async () => { await gate; return hollowedBox; },
          withPartsRemade: async (list: WorkplaneShape[]) => ({ shapes: list, remade: 0, failed: null, insert: null, insertFailed: null }),
          drawerRefusal: () => null,
          notesOnNewFrame: (n: unknown) => n,
          shellOpenSides: () => ["top"],
          statusLength: () => "2 mm",
          partsLaidOver,
          partsRemadeNote: (m: string) => m,
          hollowedAsMesh: () => false,
          outwardHollowNote: () => "",
          shellKeepsOriginal: () => false,
          HollowCalledOff: class HollowCalledOff extends Error {},
          shellToolErrorText: (e: unknown) => String(e),
          commits,
        }),
        "{ keepHollowing }",
      )();

      const p = api.keepHollowing(box, { thickness: 2, openings: "top", edges: "round", busy: false, error: null });
      await Promise.resolve();
      mutateDuringBuild({ shapesRef, historyJumpRef, historyViewStateRef });
      release();
      const kept = await p;
      return { kept, commits, notices };
    };

    // 1) Undo of ANOTHER body leaves the hollowed box unchanged -> keepHollowing MUST still land!
    const undoOther = await runKeep(({ shapesRef, historyJumpRef }) => {
      historyJumpRef.current += 1;
      shapesRef.current = [shapesRef.current[0], shape("other", 20)];
    });
    expect(undoOther.kept).toBe(true);
    expect(undoOther.commits).toHaveLength(1);

    // 2) Hollowed body itself changed -> returns false AND notifies shell.errorProjectChanged!
    const changedTarget = await runKeep(({ shapesRef }) => {
      shapesRef.current = [shape("box", 55), shapesRef.current[1]];
    });
    expect(changedTarget.kept).toBe(false);
    expect(changedTarget.commits).toHaveLength(0);
    expect(changedTarget.notices).toContain("shell.errorProjectChanged");

    // 3) History view opened -> returns false AND notifies status.historyViewBlocksEdits!
    const historyOpened = await runKeep(({ historyViewStateRef }) => {
      historyViewStateRef.current = { index: 0 };
    });
    expect(historyOpened.kept).toBe(false);
    expect(historyOpened.commits).toHaveLength(0);
    expect(historyOpened.notices).toContain("status.historyViewBlocksEdits");
  });

  it("B4: setBlend and setGroupHoleDiameters wait for drag end, flush drag history first, keep live selection, and handle Escape", async () => {
    vi.useFakeTimers();
    const interactionPiece = editorSource("const lidFollowStartRef = useRef", "const updateProjectWorkspaceSettings = useCallback");
    const blendAndHolePiece = editorSource("const setBlendNow = useCallback(", "const gridfinityLabelRunsRef = useRef");
    const piece = `${interactionPiece}
const commitShapes = (asked: WorkplaneShape[], nextSelection: string | string[] | null = []) => {
  dropPendingInteractionHistory();
  shapesRef.current = asked;
  const sel = Array.isArray(nextSelection) ? nextSelection : nextSelection ? [nextSelection] : [];
  selectedIdsRef.current = sel;
  setShapes(asked);
  const entry = editorHistoryEntry(asked, sel, [], null);
  appendHistoryEntry(entry);
  commitSelections.push(sel);
  return true;
};
${blendAndHolePiece}`;

    const createStage = () => {
      const blend = {
        ...shape("blend-1", 0),
        kind: "group" as const,
        groupOperation: "blend" as const,
        blendRadius: 4,
        blendDetail: "medium" as const,
        groupedShapes: [shape("p1", -10), shape("p2", 10)],
      };
      const holeGroup = {
        ...shape("grp-1", 40),
        kind: "group" as const,
        groupedShapes: [{ ...shape("h1", 40), hole: true, width: 4, depth: 4 }],
      };
      const other = shape("other", 100);
      const initial = [blend, holeGroup, other];
      const shapesRef = { current: initial };
      const selectedIdsRef = { current: ["other"] };
      const projectInteractionActiveRef = { current: false };
      const interactionHistoryStartRef = { current: "" };
      const interactionHistoryChangedRef = { current: false };
      const interactionHistoryTimerRef = { current: null as number | null };
      const interactionHistoryFlushRef = { current: () => undefined };
      const editorHistoryEntry = (shapes: WorkplaneShape[]) => ({ shapes, fingerprint: projectShapesFingerprint(shapes) });
      const historyRef = { current: [editorHistoryEntry(initial)] };
      const historyIndexRef = { current: 0 };
      const commitSelections: string[][] = [];
      let releaseBuild!: () => void;
      let enteredBuild!: () => void;
      const buildEntered = new Promise<void>((r) => { enteredBuild = r; });

      const appendHistoryEntry = (entry: { shapes: WorkplaneShape[]; fingerprint: string }, replace = false) => {
        const base = historyRef.current.slice(0, historyIndexRef.current + (replace ? 0 : 1));
        if (!replace && base.at(-1)?.fingerprint === entry.fingerprint) return false;
        historyRef.current = [...base, entry];
        historyIndexRef.current = historyRef.current.length - 1;
        return true;
      };

      const api = editorPiece<{
        updateProjectInteractionActive: (active: boolean) => void;
        cancelInteraction: () => void;
        setBlend: (id: string, opts: { radius?: number; detail?: string }) => Promise<{ ok: boolean }>;
        setGroupHoleDiameters: (id: string, change: { all?: number }) => Promise<void>;
      }>(
        piece,
        () => ({
          window: { setTimeout: globalThis.setTimeout.bind(globalThis), clearTimeout: globalThis.clearTimeout.bind(globalThis), addEventListener: () => undefined, removeEventListener: () => undefined },
          projectId: "p1",
          projectInteractionActive: false,
          setProjectInteractionActive: () => undefined,
          shapesRef,
          selectedIdsRef,
          notesRef: { current: [] },
          placementWorkplaneRef: { current: null },
          projectInfoRef: { current: { projectId: "p1" } },
          document: { activeElement: null },
          isTypingTarget: () => false,
          isNonTextControl: () => false,
          projectInteractionActiveRef,
          interactionHistoryStartRef,
          interactionHistoryChangedRef,
          interactionHistoryTimerRef,
          interactionHistoryFlushRef,
          heldProjectSyncTimerRef: { current: null },
          pendingProjectShapesRef: { current: null },
          historyViewStateRef: { current: null },
          historyJumpRef: { current: 0 },
          geometryAbortRef: { current: new AbortController() },
          editorClosedRef: { current: false },
          keyRunRef: { current: null },
          mcpCommandsRunningRef: { current: 0 },
          historyRef,
          historyIndexRef,
          commitRefusalRef: { current: null },
          workspaceSettingsRef: { current: {} },
          setShapes: () => undefined,
          syncProjectShapes: () => undefined,
          setNotice: () => undefined,
          t: (k: string) => k,
          dropVases: () => undefined,
          finishVases: () => false,
          useVasesSettledFirst: () => () => undefined,
          withPartsFollowing: (_a: WorkplaneShape[], b: WorkplaneShape[]) => b,
          isFollower: () => false,
          projectSceneFingerprint: (s: WorkplaneShape[]) => projectShapesFingerprint(s),
          projectShapesFingerprint,
          editorHistoryEntry,
          appendHistoryEntry,
          bodyLocked: () => false,
          groupHeld: () => false,
          bodyLockRefusalMessage: () => "locked",
          canonicalizeShape: (s: WorkplaneShape) => ({ ...s }),
          blendStretch: () => 1,
          drawnBlendRadius: (s: WorkplaneShape) => s.blendRadius,
          restoreGroupedChildren: (s: WorkplaneShape) => s.groupedShapes ?? [],
          statusLength: (n: number) => `${n} mm`,
          withHoleDiameters: async (group: WorkplaneShape, change: { all?: number }, cb: (orig: WorkplaneShape, parts: WorkplaneShape[]) => Promise<WorkplaneShape | null>) => {
            const nextParts = (group.groupedShapes ?? []).map((p) => ({ ...p, width: change.all ?? p.width, depth: change.all ?? p.depth }));
            return cb({ ...group, groupedShapes: nextParts }, nextParts);
          },
          rebuildGroupFromParts: async (asked: WorkplaneShape) => {
            enteredBuild();
            await new Promise<void>((r) => { releaseBuild = r; });
            return { group: { ...asked }, failure: "" };
          },
          commitSelections,
        }),
        "{ updateProjectInteractionActive, cancelInteraction, setBlend, setGroupHoleDiameters }",
      )();

      const dragMove = (id: string, x: number) => {
        interactionHistoryChangedRef.current = true;
        shapesRef.current = shapesRef.current.map((s) => (s.id === id ? { ...s, x } : s));
      };
      const flushMicrotasks = async () => {
        for (let i = 0; i < 6; i += 1) await Promise.resolve();
      };
      return { api, shapesRef, selectedIdsRef, historyRef, commitSelections, buildEntered, releaseBuild: () => releaseBuild(), dragMove, flushMicrotasks };
    };

    // 1) setBlend waits for drag of `other`, flushes drag as step 1, commits blend as step 2, keeps live selection ["other"].
    const s1 = createStage();
    const p1 = s1.api.setBlend("blend-1", { radius: 8 });
    await s1.buildEntered;
    s1.api.updateProjectInteractionActive(true);
    s1.dragMove("other", 150);
    s1.releaseBuild();
    await s1.flushMicrotasks();
    expect(s1.historyRef.current).toHaveLength(1);
    s1.dragMove("other", 240);
    s1.api.updateProjectInteractionActive(false);
    expect((await p1).ok).toBe(true);
    await vi.runAllTimersAsync();
    expect(s1.historyRef.current).toHaveLength(3);
    expect(s1.historyRef.current[1].shapes.find((s) => s.id === "other")?.x).toBe(240);
    expect(s1.historyRef.current[1].shapes.find((s) => s.id === "blend-1")?.blendRadius).toBe(4);
    expect(s1.historyRef.current[2].shapes.find((s) => s.id === "other")?.x).toBe(240);
    expect(s1.historyRef.current[2].shapes.find((s) => s.id === "blend-1")?.blendRadius).toBe(8);
    expect(s1.selectedIdsRef.current).toEqual(["other"]);

    // 2) setGroupHoleDiameters waits for drag of `other`, and on Esc cancels only drag while keeping new holes!
    const s2 = createStage();
    const p2 = s2.api.setGroupHoleDiameters("grp-1", { all: 7 });
    await s2.buildEntered;
    s2.api.updateProjectInteractionActive(true);
    s2.dragMove("other", 180);
    s2.releaseBuild();
    await s2.flushMicrotasks();
    expect(s2.historyRef.current).toHaveLength(1);
    s2.api.cancelInteraction();
    s2.api.updateProjectInteractionActive(false);
    await p2;
    await vi.runAllTimersAsync();
    expect(s2.shapesRef.current.find((s) => s.id === "other")?.x).toBe(100);
    expect(s2.shapesRef.current.find((s) => s.id === "grp-1")?.groupedShapes?.[0].width).toBe(7);
    expect(s2.historyRef.current).toHaveLength(2);
    expect(s2.selectedIdsRef.current).toEqual(["other"]);

    // 3) setBlend on Esc cancels only drag and keeps blend; setGroupHoleDiameters on normal drag writes 2 steps cleanly.
    const s3 = createStage();
    const p3 = s3.api.setBlend("blend-1", { radius: 9 });
    await s3.buildEntered;
    s3.api.updateProjectInteractionActive(true);
    s3.dragMove("other", 175);
    s3.releaseBuild();
    await s3.flushMicrotasks();
    expect(s3.historyRef.current).toHaveLength(1);
    s3.api.cancelInteraction();
    s3.api.updateProjectInteractionActive(false);
    expect((await p3).ok).toBe(true);
    await vi.runAllTimersAsync();
    expect(s3.shapesRef.current.find((s) => s.id === "other")?.x).toBe(100);
    expect(s3.shapesRef.current.find((s) => s.id === "blend-1")?.blendRadius).toBe(9);
    expect(s3.historyRef.current).toHaveLength(2);
    expect(s3.selectedIdsRef.current).toEqual(["other"]);

    const s4 = createStage();
    const p4 = s4.api.setGroupHoleDiameters("grp-1", { all: 9 });
    await s4.buildEntered;
    s4.api.updateProjectInteractionActive(true);
    s4.dragMove("other", 160);
    s4.releaseBuild();
    await s4.flushMicrotasks();
    expect(s4.historyRef.current).toHaveLength(1);
    s4.dragMove("other", 260);
    s4.api.updateProjectInteractionActive(false);
    await p4;
    await vi.runAllTimersAsync();
    expect(s4.historyRef.current).toHaveLength(3);
    expect(s4.historyRef.current[1].shapes.find((s) => s.id === "other")?.x).toBe(260);
    expect(s4.historyRef.current[1].shapes.find((s) => s.id === "grp-1")?.groupedShapes?.[0].width).toBe(4);
    expect(s4.historyRef.current[2].shapes.find((s) => s.id === "other")?.x).toBe(260);
    expect(s4.historyRef.current[2].shapes.find((s) => s.id === "grp-1")?.groupedShapes?.[0].width).toBe(9);
    expect(s4.selectedIdsRef.current).toEqual(["other"]);
  });

  it("B5: scheduleSketchFillUpdate and scheduleRevolveShapeUpdate survive Undo of another body's step", async () => {
    const fillPiece = editorSource("const scheduleSketchFillUpdate = useCallback(", "/**\n   * A revolved sketch body built again");
    const revPiece = editorSource("const scheduleRevolveShapeUpdate = useCallback(", "const updateShape = useCallback(");

    // 1) scheduleSketchFillUpdate survives unrelated Undo (historyJumpRef++) during debounce + build.
    const fillTarget = { id: "sk-1", sketchProfile: { fill: "solid", p: 1 } };
    const fillOther = { id: "other", x: 50 };
    const fillShapesRef = { current: [fillTarget, fillOther] as Array<Record<string, unknown>> };
    const fillJumpRef = { current: 0 };
    const fillCommits: unknown[] = [];
    const fillTimers: Array<() => void> = [];
    let releaseFill!: () => void;
    const fillGate = new Promise<void>((r) => { releaseFill = r; });

    const { scheduleSketchFillUpdate } = editorPiece<{ scheduleSketchFillUpdate: (id: string, profile: Record<string, unknown>) => void }>(
      fillPiece,
      () => ({
        window: { setTimeout: (fn: () => void) => { fillTimers.push(fn); return fillTimers.length; }, clearTimeout: () => undefined },
        sketchFillUpdateTimerRef: { current: new Map() },
        sketchFillUpdateRequestRef: { current: new Map() },
        waitingFillRef: { current: new Map() },
        shapesRef: fillShapesRef,
        projectInfoRef: { current: { projectId: "p1" } },
        historyJumpRef: fillJumpRef,
        sketchOnScreenRef: { current: false },
        historyViewStateRef: { current: null },
        editorClosedRef: { current: false },
        notesRef: { current: [] },
        selectedIdsRef: { current: ["sk-1"] },
        rebuiltBodyMayLand: (id: string, _p: unknown, fp?: string) => {
          const now = fillShapesRef.current.find((s) => s.id === id);
          return Boolean(now) && (fp === undefined || JSON.stringify([now]) === fp);
        },
        setNotice: () => undefined,
        t: (k: string) => k,
        rebuildSketchBodyFill: async (_id: string, profile: Record<string, unknown>) => {
          await fillGate;
          return { ...fillTarget, sketchProfile: profile };
        },
        sketchRebuildDropsTreatments: () => false,
        notesOnRebuiltBody: (n: unknown) => n,
        commitShapes: (next: Array<Record<string, unknown>>) => { fillShapesRef.current = next; fillCommits.push(next); return true; },
        localizedError: (m: string) => m,
        projectShapesFingerprint: (s: unknown) => JSON.stringify(s),
      }),
      "{ scheduleSketchFillUpdate }",
    )();

    scheduleSketchFillUpdate("sk-1", { fill: "hex", p: 1 });
    // Undo another body during debounce!
    fillJumpRef.current += 1;
    fillShapesRef.current = [fillTarget, { id: "other", x: 10 }];
    fillTimers.shift()!();
    // Undo another body again during build!
    fillJumpRef.current += 1;
    fillShapesRef.current = [fillTarget, { id: "other", x: 0 }];
    releaseFill();
    await new Promise((r) => setTimeout(r, 15));
    expect(fillCommits).toHaveLength(1);
    expect(fillShapesRef.current[0]).toMatchObject({ id: "sk-1", sketchProfile: { fill: "hex", p: 1 } });

    // 2) scheduleRevolveShapeUpdate survives unrelated Undo (historyJumpRef++) during debounce + build.
    const revTarget = { id: "rev-1", sketchOperation: "revolve", sketchProfile: { p: 1 }, sketchRevolve: { sweepAngle: 180 } };
    const revShapesRef = { current: [revTarget, { id: "other", x: 50 }] as Array<Record<string, unknown>> };
    const revJumpRef = { current: 0 };
    const revCommits: unknown[] = [];
    const revTimers: Array<() => void> = [];
    let releaseRev!: () => void;
    const revGate = new Promise<void>((r) => { releaseRev = r; });

    const { scheduleRevolveShapeUpdate } = editorPiece<{ scheduleRevolveShapeUpdate: (id: string, settings: Record<string, unknown>) => void }>(
      revPiece,
      () => ({
        window: { setTimeout: (fn: () => void) => { revTimers.push(fn); return revTimers.length; }, clearTimeout: () => undefined },
        sketchRevolveUpdateTimerRef: { current: new Map() },
        sketchRevolveUpdateRequestRef: { current: new Map() },
        waitingRevolveRef: { current: new Map() },
        shapesRef: revShapesRef,
        projectInfoRef: { current: { projectId: "p1" } },
        historyJumpRef: revJumpRef,
        sketchOnScreenRef: { current: false },
        historyViewStateRef: { current: null },
        editorClosedRef: { current: false },
        notesRef: { current: [] },
        selectedIdsRef: { current: ["rev-1"] },
        rebuiltBodyMayLand: (id: string, _p: unknown, fp?: string) => {
          const now = revShapesRef.current.find((s) => s.id === id);
          return Boolean(now) && (fp === undefined || JSON.stringify([now]) === fp);
        },
        setNotice: () => undefined,
        t: (k: string) => k,
        revolvedShapeWithSettings: async (_id: string, settings: Record<string, unknown>) => {
          await revGate;
          return { ...revTarget, sketchRevolve: settings };
        },
        sketchRebuildDropsTreatments: () => false,
        notesOnRebuiltBody: (n: unknown) => n,
        commitShapes: (next: Array<Record<string, unknown>>) => { revShapesRef.current = next; revCommits.push(next); return true; },
        localizedError: (m: string) => m,
        projectShapesFingerprint: (s: unknown) => JSON.stringify(s),
      }),
      "{ scheduleRevolveShapeUpdate }",
    )();

    scheduleRevolveShapeUpdate("rev-1", { sweepAngle: 270 });
    revJumpRef.current += 1;
    revShapesRef.current = [revTarget, { id: "other", x: 10 }];
    revTimers.shift()!();
    revJumpRef.current += 1;
    revShapesRef.current = [revTarget, { id: "other", x: 0 }];
    releaseRev();
    await new Promise((r) => setTimeout(r, 15));
    expect(revCommits).toHaveLength(1);
    expect(revShapesRef.current[0]).toMatchObject({ id: "rev-1", sketchRevolve: { sweepAngle: 270 } });
  });
});

describe("gp35-64: a cursor left standing in a number field is no drag", () => {
  const waitWith = (changed: boolean, typing: boolean) => {
    const piece = editorSource("const waitForInteractionEnd = useCallback(", "  useEffect(() => {\n    wakeInteractionWaiters();");
    const { waitForInteractionEnd } = editorPiece<{ waitForInteractionEnd: () => Promise<void> }>(piece, () => ({
      window: { addEventListener: () => undefined, removeEventListener: () => undefined },
      document: { activeElement: {} },
      isTypingTarget: () => typing,
      isNonTextControl: () => false,
      projectInteractionActiveRef: { current: true },
      interactionHistoryChangedRef: { current: changed },
      interactionEndWaitersRef: { current: new Set() },
      editorClosedRef: { current: false },
    }), "{ waitForInteractionEnd }")();
    return Promise.race([waitForInteractionEnd().then(() => "at once"), new Promise((resolve) => setTimeout(() => resolve("waits"), 20))]);
  };

  it("lays finished holes in at once while a field only has the focus, and still waits for a drag or a typed change", async () => {
    expect(await waitWith(false, true)).toBe("at once");
    expect(await waitWith(false, false)).toBe("waits");
    expect(await waitWith(true, true)).toBe("waits");
  });
});
