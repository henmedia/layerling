import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { editorHistoryEntry } from "@/lib/editorHistory";
import {
  exportLylProject,
  importLylProject,
  recoverReadableLylProject,
  type LylProjectDocumentV1,
  type LylProjectExportInput,
} from "@/lib/lylProject";
import { recoveredLylProjectNotice, shouldProbeLylRecovery } from "@/lib/lylRecoveryNotice";
import { sha256Hex } from "@/lib/projectAssets";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { CadDisplayEdge, ShapeKind, WorkplaneShape } from "@/types/layerling";

const TINY_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

function makeShape(kind: ShapeKind, id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind,
    color: "#12a4cc",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    locked: false,
    hidden: false,
    ...overrides,
  };
}

function makeMeshShape(id: string, name: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return makeShape("mesh", id, {
    name,
    importedMesh: {
      positions: [0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 10, 10, 0, 0, 0, 10, 0],
      baseWidth: 10,
      baseDepth: 10,
      baseHeight: 10,
      triangleCount: 2,
      sourceFormat: "json",
    },
    ...overrides,
  });
}

function makeDisplayEdges(): CadDisplayEdge[] {
  return [{ points: [0, 0, 0, 10, 0, 0, 10, 10, 0] }];
}

function exportInput(shapes: WorkplaneShape[], overrides: Partial<LylProjectExportInput> = {}): LylProjectExportInput {
  const history = overrides.history ?? [editorHistoryEntry(shapes, [])];
  return {
    projectId: "project-original",
    projectName: "Damaged test",
    createdAt: 1_700_000_000_000,
    modifiedAt: 1_700_000_100_000,
    shapes,
    history,
    historyIndex: overrides.historyIndex ?? history.length - 1,
    assets: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
    ...overrides,
  };
}

async function repack(
  packed: Uint8Array,
  mutate: (files: Record<string, Uint8Array>, doc: LylProjectDocumentV1) => Promise<void> | void,
): Promise<Uint8Array> {
  const files = unzipSync(packed);
  const doc = JSON.parse(strFromU8(files["project.json"])) as LylProjectDocumentV1;
  await mutate(files, doc);
  files["project.json"] = strToU8(JSON.stringify(doc));
  return zipSync(files);
}

describe("recoverReadableLylProject (partial recovery of damaged .lyl files)", () => {
  it("recovers readable bodies when one body has a corrupt derived mesh asset", async () => {
    const good = makeShape("box", "box-good", { name: "Good box" });
    const bad = makeMeshShape("mesh-bad", "Broken mesh");
    const packed = await exportLylProject(exportInput([good, bad]));

    const damaged = await repack(packed, async (files, doc) => {
      const meshAsset = doc.assets.find((asset) => asset.kind === "derived-mesh");
      expect(meshAsset).toBeDefined();
      const garbage = strToU8("NOT-A-VALID-LYLMESH-HEADER");
      files[meshAsset!.path] = garbage;
      meshAsset!.byteLength = garbage.byteLength;
      meshAsset!.sha256 = await sha256Hex(garbage);
    });

    await expect(importLylProject(damaged)).rejects.toThrow(/derived mesh/i);

    const recovered = await recoverReadableLylProject(damaged);
    expect(recovered).not.toBeNull();
    expect(recovered!.project.sourceProjectId).toBeUndefined();
    expect(recovered!.project.shapes.map((s) => s.id)).toEqual(["box-good"]);
    expect(recovered!.missingBodies).toEqual([{ objectId: "mesh-bad", name: "Broken mesh" }]);
    expect(recovered!.droppedHistorySteps).toBe(0);
  });

  it("recovers readable bodies when one exact body has a corrupt B-Rep or display-edge asset", async () => {
    const good = makeShape("cylinder", "cyl-good", { name: "Good cylinder" });
    const exact = makeMeshShape("exact-bad", "Broken exact body", {
      cadBrep: "DBRep_DrawableShape\nCASCADE Topology V1\nTShapes 1\n*\n",
      cadDisplayEdges: makeDisplayEdges(),
    });
    const packed = await exportLylProject(exportInput([good, exact]));

    const damagedBrep = await repack(packed, (files, doc) => {
      const brepAsset = doc.assets.find((asset) => asset.kind === "brep");
      expect(brepAsset).toBeDefined();
      files[brepAsset!.path] = strToU8("corrupted brep bytes");
    });
    await expect(importLylProject(damagedBrep)).rejects.toThrow(/invalid size|integrity/i);

    const recoveredBrep = await recoverReadableLylProject(damagedBrep);
    expect(recoveredBrep).not.toBeNull();
    expect(recoveredBrep!.project.shapes.map((s) => s.id)).toEqual(["cyl-good"]);
    expect(recoveredBrep!.missingBodies).toEqual([{ objectId: "exact-bad", name: "Broken exact body" }]);

    const damagedEdges = await repack(packed, async (files, doc) => {
      const edgeAsset = doc.assets.find((asset) => asset.kind === "display-edges");
      expect(edgeAsset).toBeDefined();
      const garbage = strToU8("BAD-EDGE-DATA");
      files[edgeAsset!.path] = garbage;
      edgeAsset!.byteLength = garbage.byteLength;
      edgeAsset!.sha256 = await sha256Hex(garbage);
    });
    await expect(importLylProject(damagedEdges)).rejects.toThrow(/display edge/i);

    const recoveredEdges = await recoverReadableLylProject(damagedEdges);
    expect(recoveredEdges).not.toBeNull();
    expect(recoveredEdges!.project.shapes.map((s) => s.id)).toEqual(["cyl-good"]);
    expect(recoveredEdges!.missingBodies).toEqual([{ objectId: "exact-bad", name: "Broken exact body" }]);
  });

  it("recovers readable bodies when a reference picture asset is missing", async () => {
    const good = makeShape("box", "box-good", { name: "Good box" });
    const picture = makeShape("box", "pic-bad", {
      name: "Missing photo",
      imagePlate: {
        dataUrl: TINY_PNG_DATA_URL,
        opacity: 1,
        aspectRatio: 1,
      },
    });
    const packed = await exportLylProject(exportInput([good, picture]));

    const damaged = await repack(packed, (files, doc) => {
      const imgAsset = doc.assets.find((asset) => asset.kind === "image");
      expect(imgAsset).toBeDefined();
      delete files[imgAsset!.path];
    });

    await expect(importLylProject(damaged)).rejects.toThrow(/Missing asset/i);

    const recovered = await recoverReadableLylProject(damaged);
    expect(recovered).not.toBeNull();
    expect(recovered!.project.shapes.map((s) => s.id)).toEqual(["box-good"]);
    expect(recovered!.missingBodies).toEqual([{ objectId: "pic-bad", name: "Missing photo" }]);
  });

  it("recovers readable bodies when an asset file is missing in the zip", async () => {
    const good = makeShape("sphere", "sphere-good", { name: "Good sphere" });
    const mesh = makeMeshShape("mesh-missing-zip", "Missing file mesh");
    const packed = await exportLylProject(exportInput([good, mesh]));

    const damaged = await repack(packed, (files, doc) => {
      const meshAsset = doc.assets.find((asset) => asset.kind === "derived-mesh");
      expect(meshAsset).toBeDefined();
      delete files[meshAsset!.path];
    });

    await expect(importLylProject(damaged)).rejects.toThrow(/Missing asset/i);

    const recovered = await recoverReadableLylProject(damaged);
    expect(recovered).not.toBeNull();
    expect(recovered!.project.shapes.map((s) => s.id)).toEqual(["sphere-good"]);
    expect(recovered!.missingBodies).toEqual([{ objectId: "mesh-missing-zip", name: "Missing file mesh" }]);
  });

  it("drops a broken history step cleanly while keeping intact history steps and current bodies", async () => {
    const step0Box = makeShape("box", "box-1", { name: "Base" });
    const step1Mesh = makeMeshShape("mesh-history-bad", "Temporary bad mesh");
    const step2Cyl = makeShape("cylinder", "cyl-2", { name: "Top" });
    const history = [
      editorHistoryEntry([step0Box], []),
      editorHistoryEntry([step0Box, step1Mesh], ["mesh-history-bad"]),
      editorHistoryEntry([step0Box, step2Cyl], ["cyl-2"]),
    ];
    const packed = await exportLylProject(exportInput([step0Box, step2Cyl], { history, historyIndex: 2 }));

    const damaged = await repack(packed, (files, doc) => {
      const meshAsset = doc.assets.find((asset) => asset.kind === "derived-mesh");
      expect(meshAsset).toBeDefined();
      delete files[meshAsset!.path];
    });

    await expect(importLylProject(damaged)).rejects.toThrow(/Missing asset/i);

    const recovered = await recoverReadableLylProject(damaged);
    expect(recovered).not.toBeNull();
    expect(recovered!.missingBodies).toEqual([]);
    expect(recovered!.droppedHistorySteps).toBe(1);
    expect(recovered!.project.shapes.map((s) => s.id)).toEqual(["box-1", "cyl-2"]);
    expect(recovered!.project.history).toHaveLength(2);
    expect(recovered!.project.historyIndex).toBe(1);
    expect(recovered!.project.history[0].shapes.map((s) => s.id)).toEqual(["box-1"]);
    expect(recovered!.project.history[1].shapes.map((s) => s.id)).toEqual(["box-1", "cyl-2"]);
  });

  it("recovers the one readable body when two of three bodies are broken", async () => {
    const keep = makeShape("box", "keep-1", { name: "Survivor" });
    const badOne = makeMeshShape("bad-1", "Broken gear");
    const badTwo = makeShape("box", "bad-2", { name: "Broken lid" });
    const packed = await exportLylProject(exportInput([keep, badOne, badTwo]));

    const damaged = await repack(packed, (files, doc) => {
      const meshAsset = doc.assets.find((asset) => asset.kind === "derived-mesh");
      delete files[meshAsset!.path];
      const badTwoNode = doc.states[0].nodes.find((node) => node.objectId === "bad-2");
      expect(badTwoNode).toBeDefined();
      (badTwoNode!.definition as Record<string, unknown>).width = -5;
    });

    await expect(importLylProject(damaged)).rejects.toThrow();

    const recovered = await recoverReadableLylProject(damaged);
    expect(recovered).not.toBeNull();
    expect(recovered!.project.shapes.map((s) => s.id)).toEqual(["keep-1"]);
    expect(recovered!.missingBodies).toEqual([
      { objectId: "bad-1", name: "Broken gear" },
      { objectId: "bad-2", name: "Broken lid" },
    ]);
  });

  it("drops a whole group when one of its members is broken rather than showing half a group", async () => {
    const survivor = makeShape("box", "solo-good", { name: "Solo" });
    const memberGood = makeShape("cylinder", "grp-good", { name: "Good part" });
    const memberBad = makeMeshShape("grp-bad", "Bad part");
    const group = makeMeshShape("group-1", "Bracket group", {
      groupedShapes: [memberGood, memberBad],
      groupOperation: "union",
    });
    const packed = await exportLylProject(exportInput([survivor, group]));

    const damaged = await repack(packed, (files, doc) => {
      const badMemberNode = doc.states[0].nodes.find((node) => node.objectId === "grp-bad");
      expect(badMemberNode).toBeDefined();
      (badMemberNode!.definition as Record<string, unknown>).height = -10;
    });

    await expect(importLylProject(damaged)).rejects.toThrow();

    const recovered = await recoverReadableLylProject(damaged);
    expect(recovered).not.toBeNull();
    expect(recovered!.project.shapes.map((s) => s.id)).toEqual(["solo-good"]);
    expect(recovered!.missingBodies).toEqual([{ objectId: "group-1", name: "Bracket group" }]);
  });

  it("returns null (no recovery button) when all bodies are broken", async () => {
    const badOne = makeMeshShape("only-1", "Broken 1");
    const badTwo = makeShape("box", "only-2", { name: "Broken 2" });
    const packed = await exportLylProject(exportInput([badOne, badTwo]));

    const damaged = await repack(packed, (files, doc) => {
      const meshAsset = doc.assets.find((asset) => asset.kind === "derived-mesh");
      delete files[meshAsset!.path];
      const node = doc.states[0].nodes.find((entry) => entry.objectId === "only-2");
      (node!.definition as Record<string, unknown>).width = Number.NaN;
    });

    await expect(importLylProject(damaged)).rejects.toThrow();
    expect(await recoverReadableLylProject(damaged)).toBeNull();
  });

  it("keeps refusal guards strictly in force for non-.lyl files, corrupt zips, unsafe paths, and unsupported versions", async () => {
    // Plain text / non-zip
    expect(await recoverReadableLylProject(strToU8("hello world"))).toBeNull();
    // Non-layerling JSON
    expect(await recoverReadableLylProject(strToU8(JSON.stringify({ schema: "other.app", shapes: [] })))).toBeNull();
    // Zip without project.json
    expect(await recoverReadableLylProject(zipSync({ "readme.txt": strToU8("nope") }))).toBeNull();
    // Truncated zip
    const valid = await exportLylProject(exportInput([makeShape("box", "b1")]));
    expect(await recoverReadableLylProject(valid.subarray(0, Math.floor(valid.byteLength / 2)))).toBeNull();
    // Unsafe asset path traversal
    const unsafePath = await repack(valid, (_files, doc) => {
      doc.assets.push({
        id: "evil",
        kind: "image",
        path: "../evil.png",
        mediaType: "image/png",
        byteLength: 4,
        sha256: "0".repeat(64),
      });
    });
    expect(await recoverReadableLylProject(unsafePath)).toBeNull();
    // Future formatVersion
    const futureVersion = await repack(valid, (_files, doc) => {
      (doc as unknown as { formatVersion: number }).formatVersion = 999;
    });
    expect(await recoverReadableLylProject(futureVersion)).toBeNull();
  });

  it("formats missing-body count, names, and dropped history steps in the recovery notice", () => {
    const named = recoveredLylProjectNotice({
      missingBodies: [{ objectId: "a", name: "Broken gear" }, { objectId: "b", name: "Broken lid" }],
      droppedHistorySteps: 2,
      droppedAttachments: 0,
    });
    expect(named).toContain("2");
    expect(named).toContain('"Broken gear"');
    expect(named).toContain('"Broken lid"');
    expect(named).toContain("2 unreadable history steps");

    const unnamed = recoveredLylProjectNotice({
      missingBodies: [{ objectId: "a" }],
      droppedHistorySteps: 0,
      droppedAttachments: 1,
    });
    expect(unnamed).toContain("1 unreadable body");
    expect(unnamed).toContain("1 unreadable attachment");

    const unusedDamaged = recoveredLylProjectNotice({
      missingBodies: [],
      droppedHistorySteps: 0,
      droppedAttachments: 0,
    });
    expect(unusedDamaged).toContain("new copy");
  });

  it("keeps the recovery offer when something unused is damaged (no body, history step, or attachment dropped)", async () => {
    const good = makeShape("box", "box-good", { name: "Good box" });
    const packed = await exportLylProject(exportInput([good]));
    // Add an unreferenced missing asset record: importLylProject refuses the archive, while recovery
    // restores all bodies, history steps, and attachments intact (missingBodies/droppedHistory/droppedAttachments all 0).
    const damagedUnused = await repack(packed, (_files, doc) => {
      doc.assets.push({
        id: "unused-missing-asset",
        kind: "image",
        path: "assets/unused.png",
        mediaType: "image/png",
        byteLength: 16,
        sha256: "a".repeat(64),
      });
    });

    await expect(importLylProject(damagedUnused)).rejects.toThrow(/Missing asset/i);
    const recovered = await recoverReadableLylProject(damagedUnused);
    expect(recovered).not.toBeNull();
    expect(recovered!.missingBodies).toEqual([]);
    expect(recovered!.droppedHistorySteps).toBe(0);
    expect(recovered!.droppedAttachments).toBe(0);
    expect(recovered!.project.shapes.map((s) => s.id)).toEqual(["box-good"]);
  });
});

const pageSource = readFileSync(path.resolve("apps/web/src/app/page.tsx"), "utf8").replace(/\r\n/g, "\n");

function cutPageSource(start: string, end: string): string {
  const from = pageSource.indexOf(start);
  const to = from < 0 ? -1 : pageSource.indexOf(end, from + start.length);
  if (from < 0 || to < 0) throw new Error(`Not found in page.tsx: ${from < 0 ? start : end}`);
  return pageSource.slice(from, to);
}

function makeFakeLylFile(bytes: Uint8Array, name = "design.lyl"): File {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return {
    name,
    size: copy.byteLength,
    lastModified: 1_700_000_000_000,
    arrayBuffer: async () => copy.buffer,
  } as unknown as File;
}

function buildOpenLylHarness(overrides: {
  importImpl: (bytes: ArrayBuffer | Uint8Array) => Promise<unknown>;
  recoverImpl: (bytes: ArrayBuffer | Uint8Array, options?: unknown) => Promise<unknown>;
  saveImpl?: () => Promise<unknown>;
}) {
  const piece = cutPageSource(
    "const openLylProjectFromFile = useCallback(async",
    "// A .lyl opened from the file manager",
  );
  const js = ts.transpileModule(`${piece}\n;return openLylProjectFromFile;`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;

  const notices: Array<{ text: string; wrong?: boolean }> = [];
  const actions: Array<{ notice: string; label: string; run: () => void }> = [];
  const recoverSpy = vi.fn(overrides.recoverImpl);

  const scope: Record<string, unknown> = {
    useCallback: (fn: unknown) => fn,
    window: { setInterval: () => 1, clearInterval: () => undefined },
    OPENING_STEPS: 4,
    OPENING_SLOW_NOTICE_MS: 60_000,
    t: (key: string) => key,
    localizedError: (msg: string) => msg,
    localizedThrownError: (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback),
    shouldProbeLylRecovery,
    setDashboardNotice: (text: string, wrong?: boolean) => { notices.push({ text, wrong }); },
    setDashboardNoticeAction: (action: { notice: string; label: string; run: () => void } | null) => {
      if (action) actions.push(action);
    },
    loadLylProject: async () => ({
      importLylProject: overrides.importImpl,
      recoverReadableLylProject: recoverSpy,
    }),
    relieveOverFineCadMeshes: async (project: unknown) => ({ project, relieved: 0 }),
    remeshCadBrepLater: async () => null,
    projectsRef: { current: [] },
    joinedWithHere: async (_existing: unknown, restored: { shapes: unknown[]; workspace: unknown; snapGrid: unknown; placementElevation: number; placementWorkplane: unknown; history: unknown[]; historyIndex: number; assets: unknown[]; attachments?: unknown[] }) => ({
      limit: null,
      ownVersion: null,
      ownVersionTrimmed: undefined,
      theirs: null,
      state: {
        shapes: restored.shapes,
        history: restored.history,
        historyIndex: restored.historyIndex,
        assets: restored.assets,
        attachments: restored.attachments ?? [],
      },
      merged: false,
      sides: {
        workspace: restored.workspace,
        snapGrid: restored.snapGrid,
        placementElevation: restored.placementElevation,
        workplane: restored.placementWorkplane,
        tape: [],
        rulers: [],
        drawing: null,
        presentation: "",
      },
      sidesJoined: false,
      file: { sides: undefined },
    }),
    dropOwnVersion: async () => undefined,
    isDesignDeleted: () => () => false,
    deletedProjectIdsRef: { current: new Set() },
    claimStoredWriteRevision: async (_id: string, now: number) => now,
    releaseStoredWriteClaim: () => undefined,
    newProject: (name: string) => ({ id: "new-id", name, shapes: 0 }),
    openFolderId: null,
    takeBackDesignStorage: () => undefined,
    writeDesignView: () => undefined,
    writeSavedViews: () => undefined,
    writeSelectionSets: () => undefined,
    writeDesignDrawingInfo: () => undefined,
    writePresentationText: () => undefined,
    writeDesignDescription: () => undefined,
    writeCornerRulers: () => undefined,
    writeTape: () => undefined,
    saveProjectShapes: overrides.saveImpl ?? (async () => ({ historyTrimmed: undefined })),
    projectShapeSaveContext: () => ({}),
    openRecoveredFromBytes: async () => ({ ok: true, message: "recovered" }),
    clearUnsavedProject: () => undefined,
    refreshSharedProjects: async () => undefined,
  };

  const openLylProjectFromFile = new Function(...Object.keys(scope), js)(...Object.values(scope)) as (
    file: File,
  ) => Promise<{ ok: boolean; message: string; recoverAction?: { label: string; run: () => void } }>;

  return { openLylProjectFromFile, notices, actions, recoverSpy };
}

function buildStoredDesignCatchHarness(overrides: {
  storedPackage: Uint8Array;
  recoverImpl: (bytes: ArrayBuffer | Uint8Array, options?: unknown) => Promise<unknown>;
}) {
  const catchPiece = cutPageSource(
    ".catch((error) => {\n        // A design that could not be read did not crash the page.",
    "return () => {\n      canceled = true;",
  );
  const js = ts.transpileModule(`return (promise) => promise${catchPiece};`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;

  const actions: Array<{ notice: string; label: string; run: () => void }> = [];
  const recoverSpy = vi.fn(overrides.recoverImpl);
  const readStoredSpy = vi.fn(async () => overrides.storedPackage);

  const scope: Record<string, unknown> = {
    markedOpening: true,
    tabId: "tab-test",
    clearDesignOpening: () => undefined,
    safeLocalStorage: () => null,
    activeProjectId: "stored-1",
    activeProject: { id: "stored-1", name: "Stored design" },
    canceled: false,
    projectShapesByIdRef: { current: {} },
    localizedError: (msg: string) => msg,
    localizedThrownError: (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback),
    t: (key: string) => key,
    setDashboardNotice: () => undefined,
    shouldProbeLylRecovery,
    readStoredProjectPackage: readStoredSpy,
    loadLylProject: async () => ({ recoverReadableLylProject: recoverSpy }),
    setDashboardNoticeAction: (action: { notice: string; label: string; run: () => void } | null) => {
      if (action) actions.push(action);
    },
    openRecoveredFromBytesRef: { current: async () => ({ ok: true, message: "ok" }) },
    setActiveProjectId: () => undefined,
    setEditorStarted: () => undefined,
    setEditorLoading: () => undefined,
    setView: () => undefined,
    showStartAddress: () => undefined,
  };

  const attachCatch = new Function(...Object.keys(scope), js)(...Object.values(scope)) as (
    promise: Promise<unknown>,
  ) => Promise<void>;

  return { attachCatch, actions, recoverSpy, readStoredSpy };
}

describe("recovery probe gating (no button when file itself is fine)", () => {
  it("shouldProbeLylRecovery rejects program-load and out-of-memory errors", () => {
    expect(shouldProbeLylRecovery(new Error("ChunkLoadError: Loading chunk 42 failed"))).toBe(false);
    expect(shouldProbeLylRecovery(new Error("WebAssembly.instantiateStreaming: network error"))).toBe(false);
    expect(shouldProbeLylRecovery(new RangeError("Array buffer allocation failed"))).toBe(false);
    expect(shouldProbeLylRecovery(new Error("Out of memory"))).toBe(false);
    expect(shouldProbeLylRecovery(new Error("Missing asset in archive"))).toBe(true);
  });

  it("does NOT probe or offer recovery when importLylProject succeeded and storing failed (browser storage full)", async () => {
    const validBytes = await exportLylProject(exportInput([makeShape("box", "b1", { name: "Box" })]));
    const quotaError = Object.assign(new Error("QuotaExceededError: Storage full"), { name: "QuotaExceededError" });
    const h = buildOpenLylHarness({
      importImpl: (bytes) => importLylProject(bytes),
      recoverImpl: (bytes, opts) => recoverReadableLylProject(bytes, opts as never),
      saveImpl: async () => { throw quotaError; },
    });

    const result = await h.openLylProjectFromFile(makeFakeLylFile(validBytes));
    expect(result.ok).toBe(false);
    expect(result.recoverAction).toBeUndefined();
    expect(h.actions).toEqual([]);
    expect(h.recoverSpy).not.toHaveBeenCalled();
  });

  it("does NOT probe or offer recovery on program-load or out-of-memory errors during file import", async () => {
    const validBytes = await exportLylProject(exportInput([makeShape("box", "b1", { name: "Box" })]));

    const hProgram = buildOpenLylHarness({
      importImpl: async () => { throw new Error("ChunkLoadError: Loading chunk 7 failed"); },
      recoverImpl: (bytes, opts) => recoverReadableLylProject(bytes, opts as never),
    });
    const resProgram = await hProgram.openLylProjectFromFile(makeFakeLylFile(validBytes));
    expect(resProgram.ok).toBe(false);
    expect(resProgram.recoverAction).toBeUndefined();
    expect(hProgram.actions).toEqual([]);
    expect(hProgram.recoverSpy).not.toHaveBeenCalled();

    const hOom = buildOpenLylHarness({
      importImpl: async () => { throw new RangeError("Array buffer allocation failed"); },
      recoverImpl: (bytes, opts) => recoverReadableLylProject(bytes, opts as never),
    });
    const resOom = await hOom.openLylProjectFromFile(makeFakeLylFile(validBytes));
    expect(resOom.ok).toBe(false);
    expect(resOom.recoverAction).toBeUndefined();
    expect(hOom.actions).toEqual([]);
    expect(hOom.recoverSpy).not.toHaveBeenCalled();
  });

  it("keeps the recovery offer when importLylProject refuses a file whose only damage is an unused asset", async () => {
    const validBytes = await exportLylProject(exportInput([makeShape("box", "b1", { name: "Box" })]));
    const damagedUnused = await repack(validBytes, (_files, doc) => {
      doc.assets.push({
        id: "unused-bad",
        kind: "image",
        path: "assets/unused.png",
        mediaType: "image/png",
        byteLength: 8,
        sha256: "b".repeat(64),
      });
    });

    const h = buildOpenLylHarness({
      importImpl: (bytes) => importLylProject(bytes),
      recoverImpl: (bytes, opts) => recoverReadableLylProject(bytes, opts as never),
    });
    const res = await h.openLylProjectFromFile(makeFakeLylFile(damagedUnused));
    expect(res.ok).toBe(false);
    expect(res.recoverAction).toBeDefined();
    expect(h.actions).toHaveLength(1);
    expect(h.recoverSpy).toHaveBeenCalledTimes(1);
  });

  it("stored browser design: does NOT probe on program-load or OOM errors, DOES probe on damaged stored package", async () => {
    const validBytes = await exportLylProject(exportInput([makeShape("box", "b1", { name: "Box" })]));
    const damaged = await repack(validBytes, (_files, doc) => {
      doc.assets.push({
        id: "unused-bad",
        kind: "image",
        path: "assets/unused.png",
        mediaType: "image/png",
        byteLength: 8,
        sha256: "c".repeat(64),
      });
    });

    const hProgram = buildStoredDesignCatchHarness({
      storedPackage: validBytes,
      recoverImpl: (bytes, opts) => recoverReadableLylProject(bytes, opts as never),
    });
    await hProgram.attachCatch(Promise.reject(new Error("Failed to fetch dynamically imported module")));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(hProgram.readStoredSpy).not.toHaveBeenCalled();
    expect(hProgram.recoverSpy).not.toHaveBeenCalled();
    expect(hProgram.actions).toEqual([]);

    const hOom = buildStoredDesignCatchHarness({
      storedPackage: validBytes,
      recoverImpl: (bytes, opts) => recoverReadableLylProject(bytes, opts as never),
    });
    await hOom.attachCatch(Promise.reject(new Error("Out of memory")));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(hOom.readStoredSpy).not.toHaveBeenCalled();
    expect(hOom.recoverSpy).not.toHaveBeenCalled();
    expect(hOom.actions).toEqual([]);

    const hDamaged = buildStoredDesignCatchHarness({
      storedPackage: damaged,
      recoverImpl: (bytes, opts) => recoverReadableLylProject(bytes, opts as never),
    });
    await hDamaged.attachCatch(Promise.reject(new Error("Missing asset in archive")));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(hDamaged.readStoredSpy).toHaveBeenCalledTimes(1);
    expect(hDamaged.recoverSpy).toHaveBeenCalledTimes(1);
    expect(hDamaged.actions).toHaveLength(1);
  });
});
