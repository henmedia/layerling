import { describe, expect, it, vi } from "vitest";
import { hydrateEditorHistoryState, notesForHistoryIndex, projectSceneFingerprint, projectShapesFingerprint, workplaneForHistoryIndex } from "@/lib/editorHistory";
import { normalizePlacementWorkplane } from "@/lib/placementWorkplane";
import { attachmentsFingerprint } from "@/lib/projectAttachments";
import { sceneShape } from "@/lib/shapeCatalog";
import { normalizeWorkspaceSettings } from "@/lib/workplaneSettings";
import { notesWithTyped } from "@/lib/workplaneNotes";
import type { EditorHistoryEntry, ProjectAttachment, WorkplaneNote, WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

const box = (id: string, x = 0): WorkplaneShape =>
  sceneShape({ id, name: id, kind: "box", color: "#4488cc", x, z: 0, elevation: 0, width: 20, depth: 20, height: 10 });

const note = (id: string, text: string): WorkplaneNote => ({ id, text, x: 0, y: 10, z: 0 });

function createStage() {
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
  const cancelPendingNoteCommit = vi.fn();
  const cancelPendingNoteCommitRef = { current: cancelPendingNoteCommit };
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
      resumePendingNotesRef: { current: (next: WorkplaneNote[]) => { notesRef.current = next; pendingNoteValueRef.current.current = next; } },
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
      notesWithTyped,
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
    pendingNoteValueRef,
    cancelPendingNoteCommit,
    clearServerSaveSchedule,
    projectInteractionActiveRef,
    setProps(patch: Partial<typeof props>) {
      props = { ...props, ...patch };
      if (patch.projectInteractionActive !== undefined) {
        projectInteractionActiveRef.current = patch.projectInteractionActive;
      }
    },
    render,
  };
}

describe("Audit gp46-17: two-tab note edits and idle server-save schedule", () => {
  it("keeps a pending local note edit when a held other-tab revision resumes after interaction ends", () => {
    const stage = createStage();
    const a = box("b1", 0);
    const nStart = note("n1", "initial");
    const nOther = note("n1", "from-tab-2");
    const nLocal = note("n1", "typing-in-tab-1");

    stage.setProps({
      projectRevision: 1,
      initialShapes: [a],
      initialHistory: [{ shapes: [a], selectedIds: [], notes: [nStart] }],
      initialHistoryIndex: 0,
    });
    stage.render();
    expect(stage.notesRef.current[0].text).toBe("initial");

    // Another tab updates the note while interaction is active in Tab 1.
    stage.setProps({
      projectInteractionActive: true,
      projectRevision: 2,
      initialShapes: [a],
      initialHistory: [{ shapes: [a], selectedIds: [], notes: [nOther] }],
      initialHistoryIndex: 0,
    });
    stage.render();
    expect(stage.notesRef.current[0].text).toBe("initial");

    // User in Tab 1 has an uncommitted debounced note edit (pendingNoteValueRef) as interaction ends.
    stage.notesRef.current = [nLocal];
    stage.pendingNoteValueRef.current.current = [nLocal];
    stage.setProps({ projectInteractionActive: false });
    stage.render();
    stage.render();

    // Tab 1's local pending note edit must NOT be overwritten by Tab 2's held revision.
    expect(stage.notesRef.current[0].text).toBe("typing-in-tab-1");
  });

  it("cancels stale pending note commit and scheduled idle server save when accepting an incoming revision", () => {
    const stage = createStage();
    const a = box("b1", 0);
    const nStart = note("n1", "initial");
    const nOther = note("n1", "from-tab-2");

    stage.setProps({
      projectRevision: 1,
      initialShapes: [a],
      initialHistory: [{ shapes: [a], selectedIds: [], notes: [nStart] }],
      initialHistoryIndex: 0,
    });
    stage.render();
    stage.cancelPendingNoteCommit.mockClear();
    stage.clearServerSaveSchedule.mockClear();

    stage.setProps({
      projectRevision: 2,
      initialShapes: [a],
      initialHistory: [{ shapes: [a], selectedIds: [], notes: [nOther] }],
      initialHistoryIndex: 0,
    });
    stage.render();

    expect(stage.notesRef.current[0].text).toBe("from-tab-2");
    expect(stage.cancelPendingNoteCommit).toHaveBeenCalledTimes(1);
    expect(stage.clearServerSaveSchedule).toHaveBeenCalledTimes(1);
  });

  it("takes another tab's bodies at once and goes on with the note being typed over them", () => {
    const stage = createStage();
    const a = box("b1", 0);
    const moved = box("b1", 25);
    const history = (shape: WorkplaneShape, notes: WorkplaneNote[]) => ({ initialShapes: [shape], initialHistory: [{ shapes: [shape], selectedIds: [], notes }], initialHistoryIndex: 0 });
    stage.setProps({ projectRevision: 1, ...history(a, [note("n1", "initial"), note("n2", "other")]) });
    stage.render();
    const typed = [note("n1", "half a sen"), note("n2", "other")];
    stage.notesRef.current = typed;
    stage.pendingNoteValueRef.current.current = typed;
    stage.setProps({ projectRevision: 2, ...history(moved, [note("n1", "initial"), note("n2", "from-tab-2")]) });
    stage.render();
    expect(stage.shapesRef.current[0].x).toBe(moved.x);
    expect(stage.notesRef.current.map((one) => one.text)).toEqual(["half a sen", "from-tab-2"]);
    expect(stage.pendingNoteValueRef.current.current?.[0].text).toBe("half a sen");
  });

  it("keeps the note being typed though the other tab took it away, and nothing when it is as it was", () => {
    const before = [note("n1", "initial"), note("n2", "other")];
    expect(notesWithTyped([note("n2", "new")], [note("n1", "words"), note("n2", "other")], before).map((one) => one.text)).toEqual(["new", "words"]);
    const theirs = [note("n2", "new")];
    expect(notesWithTyped(theirs, before, before)).toBe(theirs);
  });

  it("joins words typed here with a place given there, and the other way round", () => {
    const before = [note("n1", "initial")];
    const movedThere = [{ ...note("n1", "initial"), x: 40 }];
    expect(notesWithTyped(movedThere, [note("n1", "typed")], before)[0]).toMatchObject({ text: "typed", x: 40 });
    expect(notesWithTyped([note("n1", "typed there")], [{ ...note("n1", "initial"), x: 12 }], before)[0]).toMatchObject({ text: "typed there", x: 12 });
  });
});
