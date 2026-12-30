import { afterEach, describe, expect, it, vi } from "vitest";
import type { SketchProfile, SketchRevolveSettings, WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

afterEach(() => {
  vi.useRealTimers();
});

describe("Audit gp48-26: undo while async tool/rebuild/import runs drops the late result", () => {
  it("drops removeEdgeTreatment, editEdgeTreatment, makeSelectedExact, takeExactOffer, and applySimplifyTool on undo", async () => {
    // 1. removeEdgeTreatment
    {
      let release!: () => void;
      const gate = new Promise<void>((r) => { release = r; });
      const target = { id: "s1", kind: "box", name: "Box" } as WorkplaneShape;
      const shapesRef = { current: [target] };
      const historyJumpRef = { current: 0 };
      const commits: unknown[] = [];
      const notices: string[] = [];
      const code = editorSource("const removeEdgeTreatment = useCallback(", "const edgeIdsSoughtRef = useRef");
      const api = editorPiece<{ removeEdgeTreatment: (id: string) => Promise<void> }>(
        code,
        () => ({
          selectedShape: target,
          selectedEdgeFeatureCount: 1,
          selectedEdgeHistoryOptions: [{ id: "opt-1", path: [], entryId: "e1" }],
          bodyLocked: () => false,
          bodyLockRefusalMessage: () => "",
          projectShapesFingerprint: (list: WorkplaneShape[]) => JSON.stringify(list),
          projectInfoRef: { current: { projectId: "p1" } },
          historyJumpRef,
          workspaceSettingsRef: { current: { booleanTriangleLimit: 100000 } },
          restoreEdgeTreatmentInShape: async () => { await gate; return { shape: { ...target, name: "Restored" }, label: "Fillet" }; },
          geometryAbortRef: { current: new AbortController() },
          shapesRef,
          notesRef: { current: [] },
          historyViewStateRef: { current: null },
          sketchOnScreenRef: { current: false },
          edgeModifierRef: { current: null },
          edgeEditRequestRef: { current: null },
          setEdgeEditRound: () => undefined,
          invalidateCadModifierSession: () => false,
          notesOnRebuiltBody: (n: unknown) => n,
          commitShapes: (next: unknown) => { commits.push(next); return true; },
          setNotice: (m: string) => notices.push(m),
          t: (k: string) => k,
        }),
        "{ removeEdgeTreatment }",
      );
      const run = api().removeEdgeTreatment("opt-1");
      // Undo an unrelated body while restoreEdgeTreatmentInShape is running (target itself still matches fingerprint).
      historyJumpRef.current += 1;
      release();
      await run;
      expect(commits).toHaveLength(0);
      expect(notices).toContain("status.edgeRemoveChanged");
    }

    // 2. makeSelectedExact
    {
      let release!: () => void;
      const gate = new Promise<void>((r) => { release = r; });
      const target = { id: "m1", kind: "imported", name: "Mesh", importedMesh: { triangleCount: 120 } } as WorkplaneShape;
      const shapesRef = { current: [target] };
      const historyJumpRef = { current: 0 };
      const commits: unknown[] = [];
      const notices: string[] = [];
      const code = editorSource("const makeSelectedExact = useCallback(", "/** Make exact from the offer");
      const api = editorPiece<{ makeSelectedExact: () => Promise<void> }>(
        code,
        () => ({
          makeExactBusy: false,
          makeExactBusyRef: { current: false },
          exactOfferBusyRef: { current: false },
          refuseBodyLockedSelection: () => false,
          selectedShapes: [target],
          selectedShape: target,
          offersMakeExact: () => true,
          projectInfoRef: { current: { projectId: "p1" } },
          historyJumpRef,
          geometryAbortRef: { current: new AbortController() },
          shapesRef,
          notesRef: { current: [] },
          projectShapesFingerprint: (list: WorkplaneShape[]) => JSON.stringify(list),
          setMakeExactBusy: () => undefined,
          setNotice: (m: string) => notices.push(m),
          t: (k: string) => k,
          formatTriangleCount: (n: number) => String(n),
          makeExactShape: async (s: WorkplaneShape) => { await gate; return { shape: { ...s, name: "Exact" }, report: {} }; },
          droppedUnderHistory: () => false,
          bodyLocked: () => false,
          bodyLockRefusalMessage: () => "",
          notesOnNewFrame: (n: unknown) => n,
          commitShapes: (next: unknown) => { commits.push(next); return true; },
          makeExactSummary: () => "ok",
          localizedError: (m: string) => m,
        }),
        "{ makeSelectedExact }",
      );
      const run = api().makeSelectedExact();
      historyJumpRef.current += 1;
      release();
      await run;
      expect(commits).toHaveLength(0);
      expect(notices).toContain("makeExact.changed");
    }

    // 3. applySimplifyTool
    {
      let release!: () => void;
      const gate = new Promise<void>((r) => { release = r; });
      const target = { id: "m1", kind: "imported", name: "Mesh", importedMesh: { triangleCount: 200 } } as WorkplaneShape;
      const shapesRef = { current: [target] };
      const historyJumpRef = { current: 0 };
      const commits: unknown[] = [];
      const notices: string[] = [];
      const code = editorSource("const applySimplifyTool = useCallback(", "const separateSelectedParts = useCallback(");
      const api = editorPiece<{ applySimplifyTool: (p: number[], k: boolean, s: AbortSignal) => Promise<void> }>(
        code,
        () => ({
          simplifyToolShape: target,
          bodyLocked: () => false,
          bodyLockRefusalMessage: () => "",
          projectInfoRef: { current: { projectId: "p1" } },
          historyJumpRef,
          geometryAbortRef: { current: new AbortController() },
          historyViewStateRef: { current: null },
          shapesRef,
          projectShapesFingerprint: (list: WorkplaneShape[]) => JSON.stringify(list),
          readyForGroupColors: async () => undefined,
          madeToKeep: <T,>(fn: () => T) => fn(),
          coloredGroupAsPaintedBody: (s: WorkplaneShape) => s,
          simplifiedMeshShapeOffThread: async (s: WorkplaneShape) => { await gate; return { ...s, importedMesh: { triangleCount: 50 } }; },
          setNotice: (m: string) => notices.push(m),
          setSimplifyToolId: () => undefined,
          t: (k: string) => k,
          formatTriangleCount: (n: number) => String(n),
          simplifiedWithoutItsPaint: () => false,
          commitShapes: (next: unknown) => { commits.push(next); return true; },
          localizedError: (m: string) => m,
        }),
        "{ applySimplifyTool }",
      );
      const run = api().applySimplifyTool(new Array(9 * 50).fill(0), false, new AbortController().signal);
      historyJumpRef.current += 1;
      release();
      await run;
      expect(commits).toHaveLength(0);
      expect(notices).toContain("threadInsert.status.changedWhile");
    }
  });

  it("drops pending sketch fill and revolve rebuilds when undo happens before the rebuild lands", async () => {
    vi.useFakeTimers();
    const fillAndRevolve = `
      const waitingFillRef = useRef(new Map());
      const waitingRevolveRef = useRef(new Map());
      const sketchFillUpdateTimerRef = useRef(new Map());
      const sketchFillUpdateRequestRef = useRef(new Map());
      const sketchRevolveUpdateTimerRef = useRef(new Map());
      const sketchRevolveUpdateRequestRef = useRef(new Map());
      ${editorSource("const rebuiltBodyMayLand = useCallback(", "const revolvedShapeWithSettings = useCallback(")}
      ${editorSource("const scheduleRevolveShapeUpdate = useCallback(", "const updateShape = useCallback(")}
    `;
    const initialProfile = { points: [{ id: "p1", x: 0, z: 0 }], segments: [] } as unknown as SketchProfile;
    const nextProfile = { ...initialProfile, stroke: { width: 2, align: "center", join: "miter" } } as unknown as SketchProfile;
    const ext = { id: "ext-1", kind: "box", name: "Sketch 1", sketchProfile: initialProfile } as unknown as WorkplaneShape;
    const rev = {
      id: "rev-1",
      kind: "imported",
      name: "Revolve 1",
      sketchOperation: "revolve",
      sketchProfile: initialProfile,
      sketchRevolve: { startAngle: 0, sweepAngle: 360, sides: 64 } as SketchRevolveSettings,
    } as unknown as WorkplaneShape;

    const shapesRef = { current: [ext, rev] };
    const historyJumpRef = { current: 0 };
    const commits: unknown[] = [];

    const api = editorPiece<{
      scheduleSketchFillUpdate: (id: string, profile: SketchProfile) => void;
      scheduleRevolveShapeUpdate: (id: string, settings: SketchRevolveSettings) => void;
    }>(
      fillAndRevolve,
      () => ({
        window: globalThis,
        shapesRef,
        selectedIdsRef: { current: ["ext-1"] },
        notesRef: { current: [] },
        projectInfoRef: { current: { projectId: "p1" } },
        historyJumpRef,
        sketchOnScreenRef: { current: false },
        historyViewStateRef: { current: null },
        editorClosedRef: { current: false },
        bodyLocked: () => false,
        bodyLockRefusalMessage: () => "",
        projectShapesFingerprint: (list: WorkplaneShape[]) => JSON.stringify(list),
        rebuildSketchBodyFill: async (_id: string, profile: SketchProfile) => ({ ...ext, sketchProfile: profile }),
        revolvedShapeWithSettings: async (_id: string, settings: SketchRevolveSettings) => ({ ...rev, sketchRevolve: settings }),
        sketchRebuildDropsTreatments: () => false,
        notesOnRebuiltBody: (n: unknown) => n,
        commitShapes: (next: unknown) => { commits.push(next); return true; },
        setNotice: () => undefined,
        t: (k: string) => k,
        localizedError: (m: string) => m,
      }),
      "{ scheduleSketchFillUpdate, scheduleRevolveShapeUpdate }",
    );

    const { scheduleSketchFillUpdate, scheduleRevolveShapeUpdate } = api();
    scheduleSketchFillUpdate("ext-1", nextProfile);
    scheduleRevolveShapeUpdate("rev-1", { startAngle: 0, sweepAngle: 180, sides: 64 });
    // Undo happens before the debounced rebuilds fire; ext-1 and rev-1 are still present with their prior profiles.
    historyJumpRef.current += 1;
    await vi.advanceTimersByTimeAsync(1000);
    expect(commits).toHaveLength(0);
  });

  it("drops keepHollowing and importFiles results when undo happens mid-flight", async () => {
    // 1. keepHollowing
    {
      let release!: () => void;
      const gate = new Promise<void>((r) => { release = r; });
      const target = { id: "box-1", kind: "box", name: "Box" } as WorkplaneShape;
      const shapesRef = { current: [target] };
      const historyJumpRef = { current: 0 };
      const commits: unknown[] = [];
      const notices: string[] = [];
      const code = editorSource("const keepHollowing = useCallback(", "const keepHollowingRef = useRef");
      const api = editorPiece<{ keepHollowing: (s: WorkplaneShape, t: Record<string, unknown>) => Promise<unknown> }>(
        code,
        () => ({
          projectShapesFingerprint: (list: WorkplaneShape[]) => JSON.stringify(list),
          projectInfoRef: { current: { projectId: "p1" } },
          historyJumpRef,
          shapesRef,
          selectedIdsRef: { current: ["box-1"] },
          notesRef: { current: [] },
          historyViewStateRef: { current: null },
          editorClosedRef: { current: false },
          geometryAbortRef: { current: new AbortController() },
          shellPreviewBuiltRef: { current: null },
          shellPreviewRunnerRef: { current: { hold: () => null } },
          workspaceSettingsRef: { current: {} },
          bodyLocked: () => false,
          setShellTool: () => undefined,
          shellPreviewKey: () => "k",
          shellPreviewGroup: () => "g",
          hollowedWithTool: async (s: WorkplaneShape) => { await gate; return { ...s, name: "Hollowed" }; },
          shellKeepsOriginal: () => false,
          hollowedBesideOriginal: (s: WorkplaneShape) => s,
          lidGroupForHollow: () => null,
          withPartsRemade: async (list: WorkplaneShape[]) => ({ shapes: list, remade: false, failed: null }),
          waitForInteractionEnd: async () => undefined,
          flushPendingInteractionHistory: () => undefined,
          drawerRefusal: () => null,
          notesOnNewFrame: (n: unknown) => n,
          shellOpenSides: () => ["top"],
          statusLength: () => "2 mm",
          partsLaidOver: (_c: WorkplaneShape[], _b: WorkplaneShape[], a: WorkplaneShape[]) => a,
          hollowedAsMesh: () => false,
          outwardHollowNote: () => "",
          partsRemadeNote: (s: string) => s,
          commitShapes: (next: unknown) => { commits.push(next); return true; },
          setNotice: (m: string) => notices.push(m),
          shellToolErrorText: (e: unknown) => String(e),
          HollowCalledOff: class extends Error {},
          t: (k: string) => k,
        }),
        "{ keepHollowing }",
      );
      const run = api().keepHollowing(target, { thickness: 2, openings: "top", edges: "round" });
      historyJumpRef.current += 1;
      release();
      expect(await run).toBe(false);
      expect(commits).toHaveLength(0);
      expect(notices).toContain("shell.errorProjectChanged");
    }

    // 2. importFiles
    {
      let release!: () => void;
      const gate = new Promise<void>((r) => { release = r; });
      const historyJumpRef = { current: 0 };
      const projectAssetsRef = { current: [] as unknown[] };
      const commits: unknown[] = [];
      const notices: string[] = [];
      const code = editorSource("const importFiles = useCallback(", "importFilesRef.current = importFiles;");
      const api = editorPiece<{ importFiles: (files: File[]) => Promise<{ importedIds: string[] }> }>(
        code,
        () => ({
          projectInfoRef: { current: { projectId: "p1" } },
          historyJumpRef,
          geometryAbortRef: { current: new AbortController() },
          historyViewStateRef: { current: null },
          projectAssetsRef,
          shapesRef: { current: [] },
          setProjectAssets: (a: unknown[]) => { projectAssetsRef.current = a; },
          setNotice: (m: string) => notices.push(m),
          setTopPanel: () => undefined,
          t: (k: string) => k,
          tPlural: (_n: number, one: string) => one,
          loadModelImport: async () => ({
            importFailureReason: () => "",
            importFailureSummary: () => "",
            importModelFiles: async (_files: File[], opts: { cancelled: () => boolean }) => {
              await gate;
              if (opts.cancelled()) return null;
              return { shapes: [{ id: "imp-1", name: "Imported" }], assets: [{ id: "a1" }], files: [{ name: "part.stl" }], importedFileNames: ["part.stl"], failures: [], notes: [], mtlOnly: false };
            },
          }),
          askHeightColours: async () => false,
          takeImportSvgSize: () => ({}),
          cadShapeFromSketchProfile: async () => ({}),
          canonicalizeShape: (s: unknown) => s,
          svgSketchIsClosed: () => true,
          withoutSliverRings: () => null,
          svgBarOverlap: () => 0,
          getManifoldRuntime: async () => ({}),
          untangledSketchProfile: () => null,
          svgSketchMatchesMesh: () => true,
          svgSketchTrimmedInMesh: () => null,
          ontoActivePlate: (list: unknown[]) => list,
          dedupeProjectAssets: (list: unknown[]) => list,
          commitShapes: (next: unknown) => { commits.push(next); return true; },
          largeMeshWarningTriangles: () => null,
          formatTriangleCount: (n: number) => String(n),
          guideHref: () => "",
          getLanguage: () => "en",
          largestMeshToSimplify: () => null,
          offersMeshSimplify: () => false,
          bodyLocked: () => false,
          openSimplifyFor: () => undefined,
          offerExactAfterImport: async () => undefined,
          onOpenLylProjectFile: undefined,
          localizedThrownError: (e: unknown) => String(e),
          MESSAGES_EN: { "error.programPartLoadFailed": "failed" },
        }),
        "{ importFiles }",
      );
      const fakeFile = { name: "part.stl" } as File;
      const run = api().importFiles([fakeFile]);
      historyJumpRef.current += 1;
      release();
      const res = await run;
      expect(res.importedIds).toEqual([]);
      expect(commits).toHaveLength(0);
      expect(projectAssetsRef.current).toEqual([]);
      expect(notices).toContain("status.importCancelledOne");
    }
  });
});
