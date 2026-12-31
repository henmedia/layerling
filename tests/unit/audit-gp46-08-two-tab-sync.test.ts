import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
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
const file = (id: string, name: string): ProjectAttachment => ({
  id,
  name,
  mediaType: "text/plain",
  bytes: new Uint8Array([1, 2, 3]),
  byteLength: 3,
  sha256: `sha-${id}`,
});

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
      resumePendingNotesRef: { current: (next: WorkplaneNote[]) => { notesRef.current = next; } },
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
      pendingNoteValueRef: { current: { current: null } },
      cancelPendingNoteCommitRef: { current: () => undefined },
      clearServerSaveSchedule: () => undefined,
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
    update(patch: Partial<typeof props>) {
      props = { ...props, ...patch };
      projectInteractionActiveRef.current = props.projectInteractionActive;
      render();
    },
    shapesRef,
    notesRef,
    projectAttachmentsRef,
    placementWorkplaneRef,
    owedToPageRef,
    projectSyncTimerRef,
    historyRef,
    lastProjectShapesEchoRef,
    /** As emitProjectShapes leaves it: the scene of now is on its way to the page. */
    send() {
      const shapes = projectShapesFingerprint(shapesRef.current);
      const meta = `${projectSceneFingerprint([], notesRef.current)}|${attachmentsFingerprint(projectAttachmentsRef.current)}`;
      lastProjectShapesSyncRef.current = shapes;
      lastProjectShapesEchoRef.current = shapes;
      lastProjectMetaEchoRef.current = meta;
      sentToPageRef.current = [...sentToPageRef.current, { shapes, meta }];
    },
  };
}

describe("Audit gp46-08: two-tab local design sync and duplicate revision check", () => {
  it("applies a local revision that arrived while an inspector field was focused once the interaction ends without local edits", async () => {
    const stage = createIncomingStage();
    const initial = [box("b1", 0)];
    stage.update({ projectRevision: 1, initialShapes: initial });
    expect(stage.shapesRef.current.map((s) => s.id)).toEqual(["b1"]);

    // Tab A focuses a field (interaction active, no edits made).
    stage.update({ projectInteractionActive: true });
    // Tab B saves a new shape while Tab A is focused.
    const fromTabB = [box("b1", 0), box("b2", 30)];
    stage.update({ projectRevision: 2, initialShapes: fromTabB, projectInteractionActive: true });
    // Held during the interaction so it does not interrupt typing/dragging.
    expect(stage.shapesRef.current.map((s) => s.id)).toEqual(["b1"]);

    // User leaves the field without editing -> Tab A must take Tab B's newer state.
    stage.update({ projectInteractionActive: false });
    await new Promise((r) => setTimeout(r, 15));
    expect(stage.shapesRef.current.map((s) => s.id)).toEqual(["b1", "b2"]);
  });

  it("applies incoming notes and attachments from another tab or backup restore even when 3D shapes are unchanged", () => {
    const stage = createIncomingStage();
    const shapes = [box("b1", 0)];
    stage.update({
      projectRevision: 1,
      initialShapes: shapes,
      initialHistory: [{ shapes, selectedIds: [], notes: [] } as unknown as EditorHistoryEntry],
      initialHistoryIndex: 0,
      initialAttachments: [],
    });
    expect(stage.notesRef.current).toHaveLength(0);
    expect(stage.projectAttachmentsRef.current).toHaveLength(0);

    // Tab B adds a note and attaches a file without changing shapes.
    const nextNotes = [note("n1", "Check wall thickness")];
    const nextFiles = [file("f1", "spec.txt")];
    stage.update({
      projectRevision: 2,
      initialShapes: shapes,
      initialHistory: [{ shapes, selectedIds: [], notes: nextNotes } as unknown as EditorHistoryEntry],
      initialHistoryIndex: 0,
      initialAttachments: nextFiles,
    });

    expect(stage.notesRef.current.map((n) => n.text)).toEqual(["Check wall thickness"]);
    expect(stage.projectAttachmentsRef.current.map((a) => a.name)).toEqual(["spec.txt"]);
  });

  it("does not clobber a local edit made during interaction or an unsaved local note on a parent echo", async () => {
    const stage = createIncomingStage();
    const initial = [box("b1", 0)];
    stage.update({
      projectRevision: 1,
      initialShapes: initial,
      initialHistory: [{ shapes: initial, selectedIds: [], notes: [] } as unknown as EditorHistoryEntry],
      initialHistoryIndex: 0,
      initialAttachments: [],
    });

    // Local note edit not echoed to parent yet: a parent re-render with the opening state must not wipe it.
    stage.notesRef.current = [note("local-n", "Unsaved local note")];
    stage.update({
      projectRevision: 1,
      initialShapes: initial,
      initialHistory: [{ shapes: initial, selectedIds: [], notes: [] } as unknown as EditorHistoryEntry],
      initialHistoryIndex: 0,
      initialAttachments: [],
    });
    expect(stage.notesRef.current.map((n) => n.text)).toEqual(["Unsaved local note"]);

    // Local drag made an edit owed to the page while another tab saved: ending interaction must not wipe the local edit.
    stage.update({ projectInteractionActive: true });
    stage.shapesRef.current = [box("b1", 50)];
    stage.owedToPageRef.current = true;
    stage.update({ projectRevision: 2, initialShapes: [box("b1", 0), box("b2", 30)], projectInteractionActive: true });
    stage.update({ projectInteractionActive: false });
    await new Promise((r) => setTimeout(r, 15));
    expect(stage.shapesRef.current.map((s) => s.x)).toEqual([50]);
  });

  it("keeps an own change of the workplane, its save on the way and the steps when the page's list has it before the shapes", () => {
    const stage = createIncomingStage();
    const first = [box("b1", 0)];
    const second = [box("b1", 10)];
    const plane = normalizePlacementWorkplane({ origin: { x: 0, y: 20, z: 0 }, normal: { x: 0, y: 1, z: 0 }, xAxis: { x: 1, y: 0, z: 0 } } as never, 20);
    const steps = [{ shapes: first, selectedIds: [], notes: [] }, { shapes: second, selectedIds: [], notes: [] }] as unknown as EditorHistoryEntry[];
    stage.update({ projectRevision: 1, initialShapes: second, initialHistory: steps, initialHistoryIndex: 1, initialAttachments: [] });
    expect(stage.historyRef.current).toHaveLength(2);
    // The workplane is set here: a third step, its save waits, and the page's list hands the new plane back at once.
    stage.placementWorkplaneRef.current = plane;
    stage.historyRef.current = [...stage.historyRef.current, { shapes: second, selectedIds: [], notes: [], workplane: plane } as unknown as EditorHistoryEntry];
    const timer = setTimeout(() => undefined, 5000) as unknown as number;
    stage.projectSyncTimerRef.current = timer;
    stage.owedToPageRef.current = true;
    stage.update({ initialPlacementWorkplane: plane });
    expect(stage.projectSyncTimerRef.current).toBe(timer);
    expect(stage.historyRef.current).toHaveLength(3);
    clearTimeout(timer);
    // The stage stands in for the editor's own fingerprint: that one takes no workplane either.
    expect(editorSource("function projectMetaFingerprint(", "/** A new group or bundle")).not.toMatch(/PlacementWorkplane/);
  });

  it("keeps a value typed and taken as the field was left, though another tab saved meanwhile", async () => {
    const stage = createIncomingStage();
    const initial = [box("b1", 0)];
    stage.update({ projectRevision: 1, initialShapes: initial });
    stage.update({ projectInteractionActive: true });
    stage.update({ projectRevision: 2, initialShapes: [box("b1", 0), box("b2", 30)], projectInteractionActive: true });
    // Enter: the value is in the shapes, nothing is owed or waiting yet.
    stage.shapesRef.current = [box("b1", 42)];
    stage.update({ projectInteractionActive: false });
    await new Promise((r) => setTimeout(r, 15));
    expect(stage.shapesRef.current.map((s) => s.x)).toEqual([42]);
  });

  it("duplicateProject ignores a stale in-memory cache entry whose revision is older than source.revision", () => {
    const page = readFileSync(path.resolve(__dirname, "../../apps/web/src/app/page.tsx"), "utf8");
    const start = page.indexOf("const duplicateProject = async (projectId: string, open = false) => {");
    expect(start).toBeGreaterThan(-1);
    const body = page.slice(start, page.indexOf("const copy: DashboardProject", start));
    expect(body).toContain("cached.revision >= (source.revision ?? 0)");
  });

  it("keeps the bodies added since when an own earlier save comes back late", () => {
    const stage = createIncomingStage();
    const [first, second, third] = [[box("b1")], [box("b1"), box("b2", 30)], [box("b1"), box("b2", 30), box("b3", 60)]];
    stage.update({ initialShapes: first });
    stage.shapesRef.current = second;
    stage.send();
    stage.shapesRef.current = third;
    stage.send();
    stage.update({ initialShapes: second });
    expect(stage.shapesRef.current).toHaveLength(3);
    // The page draws again with what it still has.
    stage.update({ initialShapes: [...second] });
    expect(stage.shapesRef.current).toHaveLength(3);
    stage.update({ initialShapes: third });
    expect(stage.shapesRef.current).toHaveLength(3);
  });

  it("still takes another tab's state while an own save is on its way, and an earlier state of here once that one has come back", () => {
    const stage = createIncomingStage();
    const [first, second] = [[box("b1")], [box("b1"), box("b2", 30)]];
    stage.update({ initialShapes: first });
    stage.shapesRef.current = first;
    stage.send();
    stage.shapesRef.current = second;
    stage.send();
    stage.update({ initialShapes: [box("other")] });
    expect(stage.shapesRef.current.map((shape) => shape.id)).toEqual(["other"]);
    stage.update({ initialShapes: second });
    expect(stage.shapesRef.current).toHaveLength(2);
    stage.update({ initialShapes: first });
    expect(stage.shapesRef.current).toHaveLength(1);
  });
});
