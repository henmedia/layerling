import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

describe("Audit gp48-26: undo while async edge removal/relay, selection split, or file import runs drops the late result", () => {
  it("drops removeEdgeTreatment when undo happens while restoring the edge treatment", async () => {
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
    historyJumpRef.current += 1;
    release();
    await run;
    expect(commits).toHaveLength(0);
    expect(notices).toContain("status.edgeRemoveChanged");
  });

  it("drops importFiles and useCustomShapes.insertDesignFile when undo happens while loading", async () => {
    // 1. importFiles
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

    // 2. useCustomShapes.insertMyShape and insertDesignFile check historyJumpRef before committing
    const customSource = readFileSync(resolve("apps/web/src/lib/useCustomShapes.ts"), "utf8");
    const myStart = customSource.indexOf("const insertMyShape = useCallback(async");
    const insertStart = customSource.indexOf("const insertDesignFile = useCallback(async");
    const insertEnd = customSource.indexOf("return {", insertStart);
    const myBlock = customSource.slice(myStart, insertStart);
    const insertBlock = customSource.slice(insertStart, insertEnd);
    expect(myBlock).toContain("const sourceHistoryJump = historyJumpRef?.current;");
    expect(myBlock).toContain("historyJumpRef && historyJumpRef.current !== sourceHistoryJump");
    expect(insertBlock).toContain("const sourceHistoryJump = historyJumpRef?.current;");
    expect(insertBlock).toContain("historyJumpRef && historyJumpRef.current !== sourceHistoryJump");
    expect(editorSource("useCustomShapes({", "const noticeError")).toContain("historyJumpRef,");
  });
});
