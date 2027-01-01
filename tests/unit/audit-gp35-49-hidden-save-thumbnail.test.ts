import { describe, expect, it } from "vitest";
import { withMcpLimitNote } from "@/lib/mcpLimits";
import { isDesignPreview, ownDesignPreview } from "@/lib/serverSavePreview";
import { editorPiece, editorSource } from "./editorPiece";

const VALID_PNG = `data:image/png;base64,${"A".repeat(140)}`;
const FRESH_PNG = `data:image/png;base64,${"B".repeat(140)}`;

describe("audit gp35-49: hidden-window .lyl save, MCP save_project, snapshot, and history-state copy preserve preview and never hang (gp35-29 follow-up 5)", () => {
  it("falls back to ownPreviewRef for whole live .lyl save, MCP save_project, and snapshots when hidden capture returns empty", async () => {
    const lylPiece = editorSource("const runLylExport = useCallback(", "const exportLylDesign = useCallback(");
    const snapshotPiece = editorSource("const takeSnapshotRef = useRef", "  useEffect(() => {\n    if (!editorOpen) return;");
    const mcpSavePiece = editorSource('if (command.action === "save_project") {', 'if (command.action === "set_workplane") {');

    const ownPreviewRef = { current: { projectId: "p1", picture: VALID_PNG } };
    const historyViewStateRef = { current: null as Record<string, unknown> | null };
    const thumbnailsSeen: string[] = [];
    let captureResult = "";

    let packedText: unknown;
    const commonScope = () => ({
      isDesignPreview,
      ownDesignPreview,
      ownPreviewRef,
      capturedDesignPicture: async () => captureResult,
      EXPORT_PICTURE_DEADLINE_MS: 2500,
      vaseBeingDragged: () => false,
      projectThumbnailPngBytes: async (url: string) => {
        thumbnailsSeen.push(url);
        return url ? new Uint8Array([1, 2, 3]) : null;
      },
      lylThumbnailFiles: (bytes: Uint8Array | null) => (bytes ? { "thumbnail.png": bytes } : undefined),
      projectInfoRef: { current: { projectId: "p1", projectName: "Box", projectCreatedAt: 1 } },
      projectModifiedAtRef: { current: 2 },
      projectInteractionActiveRef: { current: false },
      historyViewStateRef,
      shapesRef: { current: [{ id: "a" }] },
      selectedIdsRef: { current: ["a"] },
      notesRef: { current: [] },
      backupFolderAskedRef: { current: false },
      addFileBackup: async () => ({ folder: "ok" }),
      projectAssetsRef: { current: {} },
      projectAttachmentsRef: { current: [] },
      workspaceSettingsRef: { current: { historyLimit: 50 } },
      snapGridRef: { current: 1 },
      placementElevationRef: { current: 0 },
      placementWorkplaneRef: { current: null },
      historyRef: { current: [{ shapes: [{ id: "a" }], notes: [] }] },
      historyIndexRef: { current: 0 },
      serverOpeningRef: { current: null },
      serverSaveProjectRef: { current: null },
      serverTyingSceneRef: { current: null },
      serverSavedByHandRef: { current: () => undefined },
      onProjectNameChangeRef: { current: null },
      parentCallbacksRef: { current: {} },
      exportLylDesignRef: { current: () => undefined },
      lylExporting: false,
      setLylExporting: () => undefined,
      setTopPanel: () => undefined,
      setNotice: () => undefined,
      t: (k: string) => k,
      localizedError: (m: string) => m,
      placementElevation: 0,
      placementWorkplane: null,
      projectCreatedAt: 1,
      projectName: "Box",
      projectId: "p1",
      snapGrid: 1,
      serverParts: null,
      designSidesNow: () => ({ tape: [], rulers: [], drawing: {} }),
      canonicalShapeList: <T,>(s: T) => s,
      projectShapesFingerprint: () => "fp",
      historyToStore: (s: unknown) => ({ entries: [{ shapes: s, notes: [] }], index: 0 }),
      editorHistoryBranch: (e: unknown[]) => ({ entries: e, index: 0 }),
      editorHistoryForExport: (e: unknown[]) => ({ entries: e, index: 0 }),
      buildDesignFromSelection: () => ({ shapes: [{ id: "a" }], assets: {}, workspace: {}, placementElevation: 0, placementWorkplane: null }),
      exportLylProject: async (input: { presentationText?: unknown }) => { packedText = input.presentationText; return new Uint8Array([80, 75]); },
      readPresentationText: () => ({ text: "Box" }),
      withMcpLimitNote,
      saveWithLessHistoryIfNeeded: async (entries: unknown[], index: number, pack: (e: unknown[], i: number) => Promise<Uint8Array>, use: (b: Uint8Array) => Promise<void>) => {
        await use(await pack(entries, index));
        return { historyTrimmed: null };
      },
      downloadBlobFile: async () => undefined,
      projectExportFileName: (n: string, ext: string) => `${n}.${ext}`,
      LYL_MEDIA_TYPE: "application/octet-stream",
      lylFileAccessSupported: () => false,
      saveProjectSnapshot: async () => undefined,
      onBackUpAllDesigns: undefined,
      mcpLiveProjectSaveFields: () => ({ projectName: "Box", createdAt: 1, modifiedAt: 2, snapGrid: 1, placementElevation: 0, placementWorkplane: null }),
      workspaceAcrossHistory: (_h: unknown, _i: unknown, _v: unknown, w: unknown) => w,
      dropEmptyFile: async () => undefined,
      readLylFileStamp: async () => null,
      rememberLylFile: () => undefined,
      forgetLylFile: () => undefined,
      writeLylFile: async () => undefined,
      backupFileBeforeOverwrite: async () => ({ kept: false, failed: false, folder: "none" }),
      shortenPickerFileName: (n: string) => n,
      allowBackupFolder: async () => false,
      projectSceneFingerprint: () => "s",
      attachmentsFingerprint: () => "a",
      settleVases: () => undefined,
      flushPendingInteractionHistory: () => undefined,
      flushPendingNoteCommitRef: { current: () => undefined },
      linkedLylFile: () => null,
      pickLylFileToSave: async () => null,
      ensureLylFileWritable: async () => true,
      hasLylFileChangedExternally: async () => false,
      backupFolderReady: async () => true,
      askForBackupFolder: async () => false,
      LYL_SNAPSHOT_LIMIT: 5,
    });

    // 1. runLylExport (live whole design, hidden window -> capture "")
    const runLylExport = editorPiece<(name: string, limit: number, target: string, selectedOnly?: boolean) => Promise<void>>(lylPiece, commonScope, "runLylExport")();
    captureResult = "";
    await runLylExport("Box", 50, "download", false);
    expect(thumbnailsSeen.at(-1)).toBe(VALID_PNG);

    // Selection-only export must NOT reuse whole-design preview from ownPreviewRef.
    await runLylExport("Box", 50, "download", true);
    expect(thumbnailsSeen.at(-1)).toBe("");

    // Fresh capture refreshes ownPreviewRef.
    captureResult = FRESH_PNG;
    await runLylExport("Box", 50, "download", false);
    expect(ownPreviewRef.current.picture).toBe(FRESH_PNG);

    // 2. MCP save_project (live whole design, hidden window -> falls back to refreshed ownPreviewRef)
    const runMcpSave = editorPiece<(params: Record<string, unknown>) => Promise<unknown>>(
      `const run = async (params: Record<string, unknown>) => { const command = { action: "save_project" }; ${mcpSavePiece} };`,
      commonScope,
      "run",
    )();
    captureResult = "";
    await runMcpSave({});
    expect(thumbnailsSeen.at(-1)).toBe(FRESH_PNG);
    // A design never saved has no id to find its presentation text by later: it is handed over.
    expect(packedText).toEqual({ text: "Box" });

    // MCP save_project in History view must NOT reuse live design's preview.
    historyViewStateRef.current = { index: 0, shapes: [{ id: "a" }], notes: [], placementElevation: 0, placementWorkplane: null };
    await runMcpSave({});
    expect(thumbnailsSeen.at(-1)).toBe("");
    historyViewStateRef.current = null;

    // 3. Automatic snapshot (takeSnapshotRef) in hidden window -> falls back to ownPreviewRef.
    const takeSnapshotRef = editorPiece<{ current: () => Promise<boolean> }>(snapshotPiece, commonScope, "takeSnapshotRef")();
    captureResult = "";
    await takeSnapshotRef.current();
    expect(thumbnailsSeen.at(-1)).toBe(FRESH_PNG);
  });

  it("createProjectFromHistoryState uses capturedDesignPicture so a hidden tab cannot hang it forever", () => {
    const branch = editorSource("const createProjectFromHistoryState = useCallback(", "const openNewDesignFromSelection = useCallback(");
    expect(branch).toContain("capturedDesignPicture()");
    expect(branch).not.toContain("window.layerlingCaptureCanvasAsync?.()");
  });
});
