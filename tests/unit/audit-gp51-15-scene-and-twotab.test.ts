import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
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
const attachment = (id: string, name: string): ProjectAttachment => ({
  id,
  name,
  mediaType: "text/plain",
  bytes: new Uint8Array([1, 2, 3]),
  byteLength: 3,
  sha256: `sha-${id}`,
});

const historyFor = (shapes: WorkplaneShape[], notes: WorkplaneNote[] = []): EditorHistoryEntry[] => [
  {
    shapes,
    selectedIds: [],
    notes,
    fingerprint: projectSceneFingerprint(shapes, notes),
    shapesFingerprint: projectShapesFingerprint(shapes),
    timestamp: 1,
  },
];

function createIncomingStage(options: { withRevision?: boolean } = {}) {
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
    sentToPageRef,
    lastSentRevisionRef,
    /** Mirrors emitProjectShapes: records the sent state and optional revision from the page. */
    send(revision?: number) {
      const shapes = projectShapesFingerprint(shapesRef.current);
      const meta = `${projectSceneFingerprint([], notesRef.current)}|${attachmentsFingerprint(projectAttachmentsRef.current)}`;
      lastProjectShapesSyncRef.current = shapes;
      lastProjectShapesEchoRef.current = shapes;
      lastProjectMetaEchoRef.current = meta;
      if (options.withRevision && typeof revision === "number" && revision > 0) {
        lastSentRevisionRef.current = Math.max(lastSentRevisionRef.current, revision);
      } else {
        sentToPageRef.current = [...sentToPageRef.current.slice(-255), { shapes, meta }];
      }
      owedToPageRef.current = false;
    },
  };
}

describe("Audit gp51-15: two-tab incoming state and late-echo handling", () => {
  it("accepts another tab's change after undo/redo A -> B -> A coalesces on the page", () => {
    const stage = createIncomingStage();
    const [A, B] = [[box("a")], [box("a"), box("b", 30)]];
    stage.update({ initialShapes: A, projectRevision: 1 });
    stage.shapesRef.current = A;
    stage.send();
    stage.shapesRef.current = B;
    stage.send();
    stage.shapesRef.current = A;
    stage.send();
    // Page coalesces and echoes only the newest state A.
    stage.update({ initialShapes: A, projectRevision: 4 });
    expect(stage.shapesRef.current.map((s) => s.id)).toEqual(["a"]);
    // Another tab now edits to B (or restores backup B): must be accepted, not ignored as stale.
    stage.update({ initialShapes: B, projectRevision: 5 });
    expect(stage.shapesRef.current.map((s) => s.id)).toEqual(["a", "b"]);
  });

  it("accepts another tab undoing back to a state this tab once sent after an intervening external change", () => {
    const stage = createIncomingStage();
    const [S1, S2, X] = [[box("s1")], [box("s1"), box("s2", 30)], [box("other")]];
    stage.update({ initialShapes: S1, projectRevision: 1 });
    stage.shapesRef.current = S1;
    stage.send();
    stage.shapesRef.current = S2;
    stage.send();
    // S2 never echoes; another tab's state X arrives and is accepted.
    stage.update({ initialShapes: X, projectRevision: 4 });
    expect(stage.shapesRef.current.map((s) => s.id)).toEqual(["other"]);
    // The other tab now undoes X back to S1 (a state this tab once sent): must be accepted.
    stage.update({ initialShapes: S1, projectRevision: 5 });
    expect(stage.shapesRef.current.map((s) => s.id)).toEqual(["s1"]);
  });

  it("ignores a late echo even after 20+ saves without an answer", () => {
    const stage = createIncomingStage({ withRevision: true });
    const states = Array.from({ length: 22 }, (_, i) => Array.from({ length: i + 1 }, (__, j) => box(`b${j}`, j * 25)));
    stage.update({ initialShapes: states[0], projectRevision: 1 });
    for (let i = 1; i < states.length; i += 1) {
      stage.shapesRef.current = states[i];
      stage.send(i + 1);
    }
    // Save #1 echoes late after 21 newer saves.
    stage.update({ initialShapes: states[1], projectRevision: 2 });
    expect(stage.shapesRef.current).toHaveLength(22);
    // Final save arrives.
    stage.update({ initialShapes: states[21], projectRevision: 22 });
    expect(stage.shapesRef.current).toHaveLength(22);
  });

  it("keeps a new local edit when a plate or setting re-renders the page with the opening state while the save is in flight", () => {
    const stage = createIncomingStage({ withRevision: true });
    const [S1, S2] = [[box("b1")], [box("b1"), box("b2", 30)]];
    // Opened at revision 1 with S1 (never sent by emitProjectShapes).
    stage.update({ initialShapes: S1, projectRevision: 1 });
    // User adds b2 and emits revision 2.
    stage.shapesRef.current = S2;
    stage.send(2);
    // Before revision 2 renders, a plate/setting change re-renders the page still holding S1 (revision 1).
    stage.update({ initialShapes: [...S1], projectRevision: 1 });
    expect(stage.shapesRef.current.map((s) => s.id)).toEqual(["b1", "b2"]);
  });

  it("accepts a restored backup of the same design whose shapes match an earlier state sent by this tab", () => {
    const stage = createIncomingStage({ withRevision: true });
    const [S1, S2] = [[box("b1")], [box("b1"), box("b2", 30)]];
    stage.update({ initialShapes: S1, projectRevision: 1 });
    stage.shapesRef.current = S2;
    stage.send(2);
    // Backup restored from dashboard with a newer revision (10) containing S1.
    stage.update({ initialShapes: S1, projectRevision: 10 });
    expect(stage.shapesRef.current.map((s) => s.id)).toEqual(["b1"]);
  });

  it("handles notes and attachments changed alone across A -> B -> A coalescing", () => {
    const stage = createIncomingStage();
    const shapes = [box("b1")];
    const [N1, N2] = [[note("n1", "one")], [note("n1", "two")]];
    const [F1, F2] = [[attachment("f1", "a.txt")], [attachment("f2", "b.txt")]];
    stage.update({ initialShapes: shapes, initialHistory: historyFor(shapes, N1), initialAttachments: F1, projectRevision: 1 });
    stage.notesRef.current = N2;
    stage.projectAttachmentsRef.current = F2;
    stage.send();
    stage.notesRef.current = N1;
    stage.projectAttachmentsRef.current = F1;
    stage.send();
    // Coalesced echo of N1/F1.
    stage.update({ initialShapes: shapes, initialHistory: historyFor(shapes, N1), initialAttachments: F1, projectRevision: 3 });
    expect(stage.notesRef.current[0]?.text).toBe("one");
    // Another tab changes notes/attachments to N2/F2: must be accepted.
    stage.update({ initialShapes: shapes, initialHistory: historyFor(shapes, N2), initialAttachments: F2, projectRevision: 4 });
    expect(stage.notesRef.current[0]?.text).toBe("two");
    expect(stage.projectAttachmentsRef.current[0]?.id).toBe("f2");
  });

  it("satisfies the two-tab model invariant across 200 random sequences with delayed echoes, undos, restores, and workspace re-renders", () => {
    let seed = 0x51a715;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const pick = <T,>(items: readonly T[]): T => items[Math.floor(rand() * items.length)]!;

    for (let trial = 0; trial < 200; trial += 1) {
      let revision = 1;
      const initial = [box("init")];
      let storage: { revision: number; shapes: WorkplaneShape[]; author: number } = { revision, shapes: initial, author: 0 };
      const tabs = [createIncomingStage({ withRevision: true }), createIncomingStage({ withRevision: true })];
      const queues: Array<Array<{ revision: number; shapes: WorkplaneShape[] }>> = [[], []];
      const localHistory: WorkplaneShape[][][] = [[initial], [initial]];

      tabs[0].update({ initialShapes: initial, projectRevision: 1 });
      tabs[1].update({ initialShapes: initial, projectRevision: 1 });
      let nextBox = 1;

      for (let step = 0; step < 30; step += 1) {
        const action = rand();
        const t = rand() < 0.5 ? 0 : 1;
        const other = 1 - t;

        if (action < 0.35) {
          // Tab t adds a body and emits a save.
          const added = box(`t${t}-b${nextBox++}`, nextBox * 10);
          const next = [...tabs[t].shapesRef.current, added];
          tabs[t].shapesRef.current = next;
          localHistory[t].push(next);
          revision += 1;
          tabs[t].send(revision);
          const snap = { revision, shapes: next };
          if (revision > storage.revision) storage = { ...snap, author: t };
          queues[t].push(snap);
          queues[other].push(snap);
        } else if (action < 0.5 && localHistory[t].length > 1) {
          // Tab t undoes to a previous state (tests A -> B -> A).
          const prev = pick(localHistory[t]);
          tabs[t].shapesRef.current = prev;
          revision += 1;
          tabs[t].send(revision);
          const snap = { revision, shapes: prev };
          if (revision > storage.revision) storage = { ...snap, author: t };
          queues[t].push(snap);
          queues[other].push(snap);
        } else if (action < 0.65 && queues[t].length > 0) {
          // Deliver a possibly stale or coalesced update from the page queue.
          const idx = rand() < 0.5 ? 0 : queues[t].length - 1;
          const msg = queues[t][idx]!;
          if (rand() < 0.7) queues[t].splice(0, idx + 1);
          const beforeIds = tabs[t].shapesRef.current.map((s) => s.id);
          const mySentRev = tabs[t].lastSentRevisionRef.current;
          tabs[t].update({ initialShapes: msg.shapes, projectRevision: msg.revision });
          // Invariant: a delayed message older than this tab's newest sent revision must NEVER overwrite its current shapes.
          if (msg.revision < mySentRev) {
            expect(tabs[t].shapesRef.current.map((s) => s.id)).toEqual(beforeIds);
          }
        } else if (action < 0.8) {
          // Workspace/plate re-render delivers the last state the page rendered (possibly older than an in-flight save).
          const stale = queues[t][0] ?? { revision: storage.revision, shapes: storage.shapes };
          const beforeIds = tabs[t].shapesRef.current.map((s) => s.id);
          const mySentRev = tabs[t].lastSentRevisionRef.current;
          tabs[t].update({ initialShapes: [...stale.shapes], projectRevision: stale.revision });
          if (stale.revision < mySentRev) {
            expect(tabs[t].shapesRef.current.map((s) => s.id)).toEqual(beforeIds);
          }
        } else {
          // Backup restore over the same design with a fresh revision.
          const restored = pick(localHistory[0]);
          revision += 1;
          const snap = { revision, shapes: restored };
          storage = { ...snap, author: -1 };
          queues[0].push(snap);
          queues[1].push(snap);
        }
      }

      // Deliver final storage state to both tabs: both must converge to the exact latest revision.
      tabs[0].update({ initialShapes: storage.shapes, projectRevision: storage.revision });
      tabs[1].update({ initialShapes: storage.shapes, projectRevision: storage.revision });
      const expectedIds = storage.shapes.map((s) => s.id);
      expect(tabs[0].shapesRef.current.map((s) => s.id)).toEqual(expectedIds);
      expect(tabs[1].shapesRef.current.map((s) => s.id)).toEqual(expectedIds);
    }
  });
});

describe("Audit gp51-15: historyRef, historyIndexRef, and notesRef never roll back on a late passive effect", () => {
  const editorLines = readFileSync(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url), "utf8").split(/\r?\n/);

  it("writes the ref before every setHistory, setHistoryIndex, and setNotes call and has no passive write-back effect", () => {
    for (const [setter, refName] of [
      ["setHistory", "historyRef"],
      ["setHistoryIndex", "historyIndexRef"],
      ["setNotes", "notesRef"],
    ] as const) {
      const pattern = new RegExp(`\\b${setter}\\(([^;]*)\\);`);
      const writers = editorLines.flatMap((line, index) => {
        const arg = pattern.exec(line)?.[1];
        return arg ? [{ at: index + 1, arg, before: editorLines.slice(Math.max(0, index - 15), index).join("\n") }] : [];
      });
      expect(writers.length).toBeGreaterThan(3);
      expect(writers.filter(({ before }) => !before.includes(`${refName}.current =`))).toEqual([]);
    }
    expect(editorLines.filter((line) => /\b(historyRef\.current = history|historyIndexRef\.current = historyIndex|notesRef\.current = notes);/.test(line))).toEqual([]);
  });
});

describe("Audit gp51-15: worker scope safety for i18n and programFileRepair", () => {
  const withoutWindow = () =>
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      get: () => {
        throw new ReferenceError("window is not defined");
      },
    });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
    Reflect.deleteProperty(globalThis, "window");
  });

  it("repairs a damaged chunk in a mocked worker scope using caches, location, and fetch without touching window", async () => {
    vi.resetModules();
    const deleted: string[] = [];
    const stored: string[] = [];
    const mockCache = {
      match: async (p: string) => (p === "/_next/static/chunks/cad.js" ? new Response("broken") : undefined),
      delete: async (p: string) => {
        deleted.push(p);
        return true;
      },
      put: async (p: string) => {
        stored.push(p);
      },
    };
    vi.stubGlobal("location", { origin: "https://layerling.test" });
    vi.stubGlobal("caches", { keys: async () => ["layerling-v1"], open: async () => mockCache });
    vi.stubGlobal("fetch", async () => new Response("console.log('ok')", { status: 200, headers: { "content-type": "application/javascript" } }));
    const { repairProgramFile, reportProgramFileMissing } = await import("@/lib/programFileRepair");
    withoutWindow();

    const ok = await repairProgramFile(new Error("ChunkLoadError (missing: https://layerling.test/_next/static/chunks/cad.js)"));
    expect(ok).toBe(true);
    expect(deleted).toEqual(["/_next/static/chunks/cad.js"]);
    expect(stored).toEqual(["/_next/static/chunks/cad.js"]);
    expect(() => reportProgramFileMissing("chunk missing")).not.toThrow();
  });

  it("keeps page event dispatch unchanged when window is present", async () => {
    vi.resetModules();
    const dispatched: Array<{ type: string; detail: unknown }> = [];
    vi.stubGlobal("window", {
      dispatchEvent: (event: CustomEvent) => {
        dispatched.push({ type: event.type, detail: event.detail });
        return true;
      },
    });
    const { reportProgramFileMissing } = await import("@/lib/programFileRepair");
    reportProgramFileMissing("chunk 42 failed");
    expect(dispatched).toHaveLength(1);
    expect(dispatched[0]?.detail).toBe("chunk 42 failed");
  });
});
