// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import {
  editorHistoryBranch,
  editorHistoryEntry,
  editorHistoryForExport,
  historyWithUnfinishedState,
  projectSceneFingerprint,
  projectShapesFingerprint,
} from "@/lib/editorHistory";
import { exportLylProject, importLylProject, lylThumbnailFiles } from "@/lib/lylProject";
import { normalizePlacementWorkplane } from "@/lib/placementWorkplane";
import { sceneShape } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { EditorHistoryEntry, ProjectAttachment, WorkplaneNote, WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

/*
 * Audit gp57-27:
 * 1. MCP `save_project` with a just-typed note (still inside the 700ms debounce window) did not flush pending note
 *    commits and skipped `historyToStore`, causing `exportLylProject` -> `hydrateEditorHistoryState` to discard the
 *    entire undo history. It also did not settle waiting vases (`settleVases`).
 * 2. Manual export (`runLylExport`) and automatic server save (`saveToServerNow`) did not guard against an active
 *    vase drag (`vaseBeingDragged`) or settle waiting vases (`settleVases`) before packing.
 * 3. `countDesignItems` omitted attachments, causing designs with only attached files to be treated as empty on Home
 *    or "+ New design".
 */

const box = (id: string, width: number): WorkplaneShape =>
  sceneShape({ id, name: id, kind: "box", color: "#4488cc", x: 0, z: 0, elevation: 0, width, depth: 20, height: 10 });

const note = (id: string, text: string): WorkplaneNote => ({ id, text, x: 0, y: 10, z: 0 });

const base64ToBytes = (b64: string) => Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));

describe("Audit gp57-27: MCP save_project notes/vases, save paths with vases, and attachments count", () => {
  it("MCP save_project flushes just-typed notes, preserves undo history, and settles waiting vases", async () => {
    const snippet = editorSource(
      'if (command.action === "save_project") {',
      'if (command.action === "set_workplane") {',
    );

    const wp = normalizePlacementWorkplane(undefined, 0);
    const s1 = [box("b1", 10)];
    const s2 = [box("b1", 20)];
    const s3 = [box("b1", 30)];
    const oldNotes = [note("n1", "old text")];
    const typedNotes = [note("n1", "old text + newly typed")];

    const historyRef = {
      current: [
        editorHistoryEntry(s1, [], [], wp),
        editorHistoryEntry(s2, [], [], wp),
        editorHistoryEntry(s3, [], oldNotes, wp),
      ] as EditorHistoryEntry[],
    };
    const historyIndexRef = { current: 2 };
    const shapesRef = { current: s3 as WorkplaneShape[] };
    const notesRef = { current: typedNotes as WorkplaneNote[] };
    const selectedIdsRef = { current: [] as string[] };
    const workspaceSettingsRef = { current: { ...DEFAULT_WORKPLANE_WORKSPACE, historyLimit: "unlimited" as const } };
    const placementWorkplaneRef = { current: wp };
    const placementElevationRef = { current: 0 };
    const snapGridRef = { current: DEFAULT_SNAP_GRID };
    const projectAssetsRef = { current: [] };
    const projectAttachmentsRef = { current: [] as ProjectAttachment[] };
    const projectInfoRef = { current: { projectId: "p1", projectName: "Part", projectCreatedAt: 1_700_000_000_000 } };
    const projectModifiedAtRef = { current: 1_700_000_100_000 };
    const projectInteractionActiveRef = { current: false };
    const historyViewStateRef = { current: null };
    const ownPreviewRef = { current: null };

    const settledVaseShapes = [box("b1", 55)];
    let vaseSettled = false;
    const settleVases = vi.fn(() => {
      if (vaseSettled) return;
      vaseSettled = true;
      shapesRef.current = settledVaseShapes;
      historyRef.current = [...historyRef.current, editorHistoryEntry(settledVaseShapes, [], notesRef.current, wp)];
      historyIndexRef.current = historyRef.current.length - 1;
    });
    let noteFlushed = false;
    const flushPendingNoteCommitRef = {
      current: vi.fn(() => {
        if (noteFlushed) return;
        noteFlushed = true;
        historyRef.current = [...historyRef.current, editorHistoryEntry(shapesRef.current, [], notesRef.current, wp)];
        historyIndexRef.current = historyRef.current.length - 1;
      }),
    };
    const historyToStore = (storedShapes: WorkplaneShape[] = shapesRef.current, fp = projectShapesFingerprint(storedShapes)) =>
      historyWithUnfinishedState(
        historyRef.current,
        historyIndexRef.current,
        fp,
        () => editorHistoryEntry(storedShapes, selectedIdsRef.current, notesRef.current, placementWorkplaneRef.current),
        workspaceSettingsRef.current.historyLimit,
        Date.now(),
        projectSceneFingerprint(storedShapes, notesRef.current, placementWorkplaneRef.current),
      );

    const run = editorPiece<() => Promise<{ bytes: number; historySteps: number; base64: string }>>(
      `const run = async () => {\n${snippet}\n};`,
      () => ({
        command: { action: "save_project" },
        params: {},
        projectInteractionActiveRef,
        vaseBeingDragged: () => false,
        settleVases,
        flushPendingNoteCommitRef,
        historyToStore,
        t: (k: string) => k,
        projectInfoRef,
        workspaceSettingsRef,
        capturedDesignPicture: async () => "",
        EXPORT_PICTURE_DEADLINE_MS: 50,
        historyViewStateRef,
        isDesignPreview: () => false,
        ownPreviewRef,
        ownDesignPreview: () => null,
        lylThumbnailFiles,
        projectThumbnailPngBytes: async () => null,
        editorHistoryBranch,
        editorHistoryForExport,
        historyRef,
        historyIndexRef,
        shapesRef,
        notesRef,
        mcpLiveProjectSaveFields: (s: { projectInfo: { projectName: string; projectCreatedAt: number }; projectModifiedAt: number; snapGrid: string; placementElevation: number; placementWorkplane: unknown }) => ({
          projectName: s.projectInfo.projectName,
          createdAt: s.projectInfo.projectCreatedAt,
          modifiedAt: s.projectModifiedAt,
          snapGrid: s.snapGrid,
          placementElevation: s.placementElevation,
          placementWorkplane: s.placementWorkplane,
          sketchPlacementWorkplane: s.placementWorkplane,
        }),
        projectModifiedAtRef,
        snapGridRef,
        placementElevationRef,
        placementWorkplaneRef,
        exportLylProject,
        readPresentationText: () => null,
        projectAssetsRef,
        projectAttachmentsRef,
        workspaceAcrossHistory: () => workspaceSettingsRef.current,
        withMcpLimitNote: (out: unknown) => out,
        projectExportFileName: (name: string, ext: string) => `${name}.${ext}`,
      }),
      "run",
    )();

    const result = await run();
    expect(flushPendingNoteCommitRef.current).toHaveBeenCalled();
    expect(settleVases).toHaveBeenCalled();

    const parsed = await importLylProject(base64ToBytes(result.base64));
    expect(parsed.shapes.map((shape) => shape.width)).toEqual([55]);
    expect(parsed.notes.map((entry) => entry.text)).toEqual(["old text + newly typed"]);
    expect(parsed.history.length).toBeGreaterThanOrEqual(4);
  });

  it("runLylExport blocks during active vase drag and settles waiting vases before packing", async () => {
    const snippet = editorSource(
      "const runLylExport = useCallback(async (",
      "const exportLylDesign = useCallback(",
    );
    const notices: string[] = [];
    let dragging = true;
    const settleVases = vi.fn();
    const runLylExport = editorPiece<(name: string, limit: number, target?: string) => Promise<void>>(
      snippet,
      () => ({
        lylExporting: false,
        historyViewStateRef: { current: null },
        selectedIdsRef: { current: [] },
        shapesRef: { current: [box("b1", 20)] },
        setNotice: (msg: string) => notices.push(msg),
        t: (k: string) => k,
        parentCallbacksRef: { current: {} },
        projectInteractionActiveRef: { current: false },
        vaseBeingDragged: () => dragging,
        settleVases,
        projectInfoRef: { current: { projectId: "p1", projectName: "Part", projectCreatedAt: 1 } },
        projectName: "Part",
        projectCreatedAt: 1,
        placementElevation: 0,
        placementWorkplane: normalizePlacementWorkplane(undefined, 0),
        snapGrid: DEFAULT_SNAP_GRID,
        lylFileAccessSupported: () => false,
        workspaceSettingsRef: { current: DEFAULT_WORKPLANE_WORKSPACE },
        setLylExporting: () => undefined,
        serverParts: null,
        capturedDesignPicture: async () => "",
        isDesignPreview: () => false,
        ownPreviewRef: { current: null },
        ownDesignPreview: () => null,
        lylThumbnailFiles,
        projectThumbnailPngBytes: async () => null,
        flushPendingNoteCommitRef: { current: vi.fn() },
        handOnWaitingShapesRef: { current: vi.fn() },
        contentRevisionRef: { current: () => 0 },
        notesRef: { current: [] },
        projectAssetsRef: { current: [] },
        projectAttachmentsRef: { current: [] },
        snapGridRef: { current: DEFAULT_SNAP_GRID },
        placementElevationRef: { current: 0 },
        placementWorkplaneRef: { current: normalizePlacementWorkplane(undefined, 0) },
        designSidesNow: () => ({}),
        serverOpeningRef: { current: null },
        canonicalShapeList: (x: unknown) => x,
        projectShapesFingerprint: () => "fp",
        editorHistoryBranch,
        editorHistoryForExport,
        historyRef: { current: [] },
        historyIndexRef: { current: 0 },
        historyToStore: () => ({ entries: [], index: 0 }),
        buildDesignFromSelection: () => null,
        exportLylProject: async () => { throw new Error("stop-after-settle"); },
        saveWithLessHistoryIfNeeded: async (_h: unknown, _i: unknown, pack: (h: unknown[], i: number) => Promise<unknown>) => { await pack([], 0); return {}; },
        localizedError: (m: string) => m,
        setExportNotice: () => undefined,
        setExportBusy: () => undefined,
        exportLylDesignRef: { current: async () => undefined },
        lylSaveRunningRef: { current: false },
        linkedLylFile: () => null,
        ensureLylFileWritable: async () => false,
        lylFileChangedElsewhere: async () => false,
        pickLylFileToSave: async () => null,
        projectExportFileName: (n: string, e: string) => `${n}.${e}`,
        allowBackupFolderForSave: async () => "none",
        readPresentationText: () => null,
        workspaceAcrossHistory: () => DEFAULT_WORKPLANE_WORKSPACE,
        exportNameWithAddition: (n: string) => n,
        addFileBackup: async () => ({ backup: null, folder: "none" }),
        writeLylFile: async () => undefined,
        rememberLylFile: () => undefined,
        downloadBlobFile: async () => undefined,
        rememberManualBackup: () => undefined,
        setServerSaveNotice: () => undefined,
        serverTyingSceneRef: { current: null },
        serverSavedByHandRef: { current: () => undefined },
        backupFolderAskedRef: { current: false },
        allowBackupFolder: async () => false,
        projectModifiedAtRef: { current: 1 },
      }),
      "runLylExport",
    )();

    // 1. Active vase drag refuses with finishBeforeSave.
    await runLylExport("Part", 50, "download");
    expect(notices).toEqual(["status.finishBeforeSave"]);
    expect(settleVases).not.toHaveBeenCalled();

    // 2. Released waiting vase settles before packing.
    dragging = false;
    await runLylExport("Part", 50, "download");
    expect(settleVases).toHaveBeenCalledTimes(1);
  });

  it("saveToServerNow defers while dragging a vase and settles waiting vases before packing", async () => {
    const snippet = editorSource(
      "const saveToServerNow = useCallback(async (",
      "const saveToServerRef = useRef",
    );
    let dragging = true;
    const mayGoCalls: Array<{ held: boolean }> = [];
    const settleVases = vi.fn();
    const flushPendingNoteCommitRef = { current: vi.fn() };
    const scheduleServerSaveRetry = vi.fn();
    const saveToServerNow = editorPiece<() => Promise<void>>(
      snippet,
      () => ({
        parentCallbacksRef: { current: { onSaveSharedProject: vi.fn(async () => "ok") } },
        serverFileName: "Part.lyl",
        serverSaveEditorGoneRef: { current: false },
        serverParts: {
          mayGo: (arg: { held: boolean }) => {
            mayGoCalls.push({ held: arg.held });
            return arg.held ? "later" : "now";
          },
          begin: () => () => undefined,
          packing: () => ({}),
          gaveUp: () => undefined,
        },
        serverSavePendingRef: { current: true },
        serverSaveStoppedRef: { current: false },
        serverOpeningRef: { current: null },
        serverSaveRunningRef: { current: false },
        projectInteractionActiveRef: { current: false },
        pointerPressedRef: { current: false },
        vaseBeingDragged: () => dragging,
        settleVases,
        flushPendingNoteCommitRef,
        scheduleServerSaveRetry,
        SERVER_SAVE_BUSY_MS: 900,
        SERVER_SAVE_PICTURE_MS: 50,
        projectInfoRef: { current: { projectId: "p1", projectName: "Part", projectCreatedAt: 1 } },
        projectName: "Part",
        projectCreatedAt: 1,
        placementElevation: 0,
        placementWorkplane: normalizePlacementWorkplane(undefined, 0),
        snapGrid: DEFAULT_SNAP_GRID,
        historyViewStateRef: { current: false },
        ownDesignPreview: () => "data:image/png;base64,iVBORw0KGgo=",
        ownPreviewRef: { current: { projectId: "p1", picture: "data:image/png;base64,iVBORw0KGgo=" } },
        serverSaveLeavingPictureRef: { current: null },
        serverSaveCaptureRef: { current: null },
        isDesignPreview: () => true,
        serverSavePreview: () => ({ picture: "data:image/png;base64,iVBORw0KGgo=", retry: false }),
        lylThumbnailFiles,
        projectThumbnailPngBytes: async () => null,
        shapesRef: { current: [box("b1", 20)] },
        notesRef: { current: [] },
        projectAssetsRef: { current: [] },
        projectAttachmentsRef: { current: [] },
        workspaceSettingsRef: { current: DEFAULT_WORKPLANE_WORKSPACE },
        snapGridRef: { current: DEFAULT_SNAP_GRID },
        placementElevationRef: { current: 0 },
        placementWorkplaneRef: { current: normalizePlacementWorkplane(undefined, 0) },
        designSidesNow: () => ({}),
        canonicalShapeList: (x: unknown) => x,
        projectShapesFingerprint: () => "fp",
        historyToStore: () => ({ entries: [], index: 0 }),
        saveWithLessHistoryIfNeeded: async () => { throw new Error("stop-after-settle"); },
        exportLylProject,
        serverSaveFailuresRef: { current: 0 },
        serverSaveRetryDelay: () => 5000,
        SERVER_SAVE_IDLE_MS: 5000,
        setNotice: () => undefined,
        t: (k: string) => k,
        localizedError: (m: string) => m,
        clearServerSaveSchedule: () => undefined,
      }),
      "saveToServerNow",
    )();

    await saveToServerNow();
    expect(mayGoCalls[0]?.held).toBe(true);
    expect(scheduleServerSaveRetry).toHaveBeenCalled();
    expect(settleVases).not.toHaveBeenCalled();

    dragging = false;
    await saveToServerNow().catch(() => undefined);
    expect(mayGoCalls[1]?.held).toBe(false);
    expect(settleVases).toHaveBeenCalledTimes(1);
    expect(flushPendingNoteCommitRef.current).toHaveBeenCalledTimes(1);
  });

  it("countDesignItems counts attachments so attachment-only designs are not treated as empty", () => {
    const snippet = editorSource(
      "const countDesignItems = useCallback(() => {",
      "const leaveEditor = useCallback(",
    );
    const countDesignItems = editorPiece<() => number>(
      snippet,
      () => ({
        sketchActiveRef: { current: false },
        sketchHasWork: () => false,
        sketchHistoryRef: { current: [] },
        sketchHistoryIndexRef: { current: 0 },
        shapesRef: { current: [] },
        notesRef: { current: [] },
        projectAttachmentsRef: { current: [{ id: "att-1", name: "spec.pdf" }] },
      }),
      "countDesignItems",
    )();

    expect(countDesignItems()).toBe(1);
  });
});
