// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { hydrateEditorHistoryState, notesForHistoryIndex, projectSceneFingerprint, projectShapesFingerprint, workplaneForHistoryIndex } from "@/lib/editorHistory";
import { normalizePlacementWorkplane } from "@/lib/placementWorkplane";
import { attachmentsFingerprint } from "@/lib/projectAttachments";
import { sceneShape } from "@/lib/shapeCatalog";
import { hasPendingSketchDraftWrites, saveSketchDraft } from "@/lib/sketchDraftStore";
import { normalizeWorkspaceSettings } from "@/lib/workplaneSettings";
import type { EditorHistoryEntry, ProjectAttachment, WorkplaneNote, WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

const box = (id: string, width = 20): WorkplaneShape =>
  sceneShape({ id, name: id, kind: "box", color: "#4488cc", x: 0, z: 0, elevation: 0, width, depth: 20, height: 10 });

const note = (id: string, text: string): WorkplaneNote => ({ id, text, x: 0, y: 10, z: 0 });

function createIncomingStage() {
  const source = editorSource(
    "const [serverTakeRound, setServerTakeRound] = useState(0);",
    "// A design opened with hidden shapes says so once",
  );
  const shapesRef = { current: [] as WorkplaneShape[] };
  const notesRef = { current: [] as WorkplaneNote[] };
  const selectedIdsRef = { current: [] as string[] };
  const projectAssetsRef = { current: [] as unknown[] };
  const namedProjectAssetsRef = { current: new Set<string>() };
  const projectAttachmentsRef = { current: [] as ProjectAttachment[] };
  const placementElevationRef = { current: 0 };
  const placementWorkplaneRef = { current: normalizePlacementWorkplane(undefined, 0) };
  const historyRef = { current: [] as EditorHistoryEntry[] };
  const historyIndexRef = { current: 0 };
  const historyJumpRef = { current: 0 };
  const lastProjectIdRef = { current: null as string | null };
  const lastProjectShapesSyncRef = { current: "" };
  const lastProjectShapesEchoRef = { current: null as string | null };
  const lastProjectMetaEchoRef = { current: null as string | null };
  const sentToPageRef = { current: [] as { shapes: string; meta: string }[] };
  const lastSentRevisionRef = { current: 0 };
  const localStateHeldRef = { current: false };
  const owedToPageRef = { current: false };
  const projectSyncTimerRef = { current: null as number | null };
  const pendingProjectShapesRef = { current: null as WorkplaneShape[] | null };
  const pendingNoteValueRef = { current: { current: null as WorkplaneNote[] | null } };
  const cancelPendingNoteCommitRef = { current: vi.fn() };
  const clearServerSaveSchedule = vi.fn();
  const projectInteractionActiveRef = { current: false };
  const interactionStartShapesRef = { current: null as WorkplaneShape[] | null };
  const projectHydratingRef = { current: false };
  const openGroupHistoryRef = { current: new Map() };
  const sketchRebuildFailedRef = { current: new Set() };
  const honeycombConvertedRef = { current: new Set() };
  const surfaceTextureRunsRef = { current: new Set() };
  const historyViewStateRef = { current: null };
  const serverOpeningRef = { current: null };
  const serverSaveStoppedRef = { current: false };
  const serverSavePendingRef = { current: false };
  const serverSaveFailuresRef = { current: 0 };
  const serverSavedFingerprintRef = { current: null as unknown };
  const serverSaveProjectRef = { current: null as string | null };
  const serverStoppedSaidRef = { current: "" };
  const hiddenNoticedProjectRef = { current: null as string | null };
  const hiddenNoticePendingRef = { current: false };

  let props = {
    projectId: "design-1" as string | null,
    projectRevision: 1,
    projectInteractionActive: false,
    initialShapes: [] as WorkplaneShape[],
    initialHistory: [] as EditorHistoryEntry[],
    initialHistoryIndex: 0,
    initialAssets: [] as unknown[],
    initialAttachments: [] as ProjectAttachment[],
    initialPlacementElevation: 0,
    initialPlacementWorkplane: undefined as ReturnType<typeof normalizePlacementWorkplane> | undefined,
  };

  const render = editorPiece<void>(
    source,
    () => ({
      ...props,
      serverParts: undefined,
      serverFileName: null,
      initialWorkspace: undefined,
      NO_ATTACHMENTS: [],
      SERVER_SAVE_IDLE_MS: 2000,
      shapesRef,
      notes: notesRef.current,
      notesRef,
      selectedIdsRef,
      projectAssetsRef,
      namedProjectAssetsRef,
      projectAttachmentsRef,
      placementElevationRef,
      placementWorkplaneRef,
      historyRef,
      historyIndexRef,
      historyJumpRef,
      lastProjectIdRef,
      lastProjectShapesSyncRef,
      lastProjectShapesEchoRef,
      lastProjectMetaEchoRef,
      sentToPageRef,
      lastSentRevisionRef,
      localStateHeldRef,
      owedToPageRef,
      projectSyncTimerRef,
      pendingProjectShapesRef,
      pendingNoteValueRef,
      cancelPendingNoteCommitRef,
      clearServerSaveSchedule,
      projectInteractionActiveRef,
      interactionStartShapesRef,
      projectHydratingRef,
      openGroupHistoryRef,
      sketchRebuildFailedRef,
      honeycombConvertedRef,
      surfaceTextureRunsRef,
      historyViewStateRef,
      serverOpeningRef,
      serverSaveStoppedRef,
      serverSavePendingRef,
      serverSaveFailuresRef,
      serverSavedFingerprintRef,
      serverSaveProjectRef,
      serverStoppedSaidRef,
      hiddenNoticedProjectRef,
      hiddenNoticePendingRef,
      canonicalShapeList: (list: WorkplaneShape[]) => list,
      projectShapesFingerprint,
      projectSceneFingerprint,
      attachmentsFingerprint,
      projectMetaFingerprint: (notes: WorkplaneNote[], attachments: ProjectAttachment[]) =>
        `${projectSceneFingerprint([], notes)}|${attachmentsFingerprint(attachments)}`,
      notesForHistoryIndex,
      hydrateEditorHistoryState,
      workplaneForHistoryIndex,
      normalizePlacementWorkplane,
      normalizeWorkspaceSettings,
      dedupeProjectAssets: (a: unknown[]) => a,
      designPartsOf: () => ({ attachments: [], notes: [] }),
      mergeServerParts: () => null,
      takeMergedParts: () => undefined,
      forgetGroupDisplayMeshes: () => undefined,
      clearPaintedMeshCache: () => undefined,
      dropVases: () => undefined,
      scheduleServerSaveRetry: () => undefined,
      setProjectAssets: () => undefined,
      setProjectAttachments: () => undefined,
      setPlacementElevation: () => undefined,
      setPlacementWorkplane: () => undefined,
      setOpenGroupLevels: () => undefined,
      setHistoryViewIndex: () => undefined,
      setShapes: () => undefined,
      setNotes: () => undefined,
      setSelectedIds: () => undefined,
      setHistory: () => undefined,
      setHistoryIndex: () => undefined,
      setNotice: () => undefined,
      window: globalThis,
    }),
  );

  return {
    shapesRef,
    notesRef,
    owedToPageRef,
    projectSyncTimerRef,
    pendingProjectShapesRef,
    localStateHeldRef,
    update(patch: Partial<typeof props>) {
      props = { ...props, ...patch };
      projectInteractionActiveRef.current = props.projectInteractionActive;
      render();
    },
  };
}

describe("Audit gp46-19: two-tab pending-sync guard and sketch draft write tracking", () => {
  it("does not overwrite a just-committed note or size during its 120ms/180ms sync window when another tab saves", () => {
    const stage = createIncomingStage();
    const initial = [box("b1", 20)];
    stage.update({
      projectRevision: 1,
      initialShapes: initial,
      initialHistory: [{ shapes: initial, selectedIds: [], notes: [note("n1", "start")] } as unknown as EditorHistoryEntry],
      initialHistoryIndex: 0,
    });

    // Tab 1 commits a note (pendingNoteValueRef is now null, owedToPageRef & projectSyncTimerRef are active for 120ms).
    stage.notesRef.current = [note("n1", "just-committed-in-tab-1")];
    stage.owedToPageRef.current = true;
    const timer = setTimeout(() => undefined, 5000) as unknown as number;
    stage.projectSyncTimerRef.current = timer;

    // Tab 2 saves a different shape width during that 120ms window.
    const tab2Shapes = [box("b1", 40)];
    stage.update({
      projectRevision: 2,
      initialShapes: tab2Shapes,
      initialHistory: [{ shapes: tab2Shapes, selectedIds: [], notes: [note("n1", "start")] } as unknown as EditorHistoryEntry],
      initialHistoryIndex: 0,
    });

    // Tab 1's note and pending sync timer must NOT be wiped or cancelled!
    expect(stage.notesRef.current[0].text).toBe("just-committed-in-tab-1");
    expect(stage.projectSyncTimerRef.current).toBe(timer);
    clearTimeout(timer);
  });

  it("does not overwrite a finished drag/Enter edit waiting in pendingProjectShapesRef during the 180ms grace window", () => {
    const stage = createIncomingStage();
    const initial = [box("b1", 20)];
    stage.update({ projectRevision: 1, initialShapes: initial });

    // User pressed Enter in a size field: interaction ended, edited shape sits in pendingProjectShapesRef for 180ms.
    const edited = [box("b1", 65)];
    stage.shapesRef.current = edited;
    stage.pendingProjectShapesRef.current = edited;

    // Tab 2 saves width 35 during the 180ms grace window.
    stage.update({ projectRevision: 2, initialShapes: [box("b1", 35)] });
    expect(stage.shapesRef.current[0].width).toBe(65);
  });

  it("tracks in-flight sketch draft writes via hasPendingSketchDraftWrites()", async () => {
    expect(hasPendingSketchDraftWrites()).toBe(false);
    // Stub indexedDB.open so we can observe the pending flag mid-write.
    let resolveOpen: ((db: unknown) => void) | null = null;
    const origIdb = globalThis.indexedDB;
    vi.stubGlobal("indexedDB", {
      open: () => {
        const req: Record<string, unknown> = {};
        resolveOpen = () => {
          req.error = new Error("abort-test");
          (req.onerror as (() => void) | undefined)?.();
        };
        return req;
      },
    });
    try {
      const p = saveSketchDraft({
        id: "draft-1",
        operation: "extrude",
        profile: { segments: [], points: [] },
        workplane: normalizePlacementWorkplane(undefined, 0),
        editingId: null,
        turn: null,
        anchor: null,
        savedAt: Date.now(),
      });
      expect(hasPendingSketchDraftWrites()).toBe(true);
      resolveOpen?.(null);
      await p;
      expect(hasPendingSketchDraftWrites()).toBe(false);
    } finally {
      vi.stubGlobal("indexedDB", origIdb);
    }
  });
});
