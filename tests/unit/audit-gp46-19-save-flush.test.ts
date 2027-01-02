// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INPUT_PAUSE_MAX_MS, INPUT_PAUSE_MS, waitForInputPause, watchUserInput } from "@/lib/inputPause";
import { projectShapesFingerprint } from "@/lib/editorHistory";
import { sceneShape } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";
import { editorPiece, editorSource } from "./editorPiece";

const box = (id: string, width: number): WorkplaneShape =>
  sceneShape({ id, name: id, kind: "box", color: "#4488cc", x: 0, z: 0, elevation: 0, width, depth: 20, height: 10 });

describe("Audit gp46-19: immediate exit flush and release-parity inputPause timing", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.advanceTimersByTime(60_000);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("does not extend waitForInputPause on pointerup after holding a button (matches 1.218.0)", async () => {
    watchUserInput();
    const down = Object.assign(new Event("pointerdown"), { pointerId: 11 });
    window.dispatchEvent(down);
    await vi.advanceTimersByTimeAsync(500);
    const up = Object.assign(new Event("pointerup"), { pointerId: 11 });
    window.dispatchEvent(up);

    let done = false;
    void waitForInputPause().then(() => { done = true; });
    // 500 ms already passed since pointerdown; only 400 ms remain until INPUT_PAUSE_MS (900 ms).
    await vi.advanceTimersByTimeAsync(INPUT_PAUSE_MS - 450);
    expect(done).toBe(true);
  });

  it("flushes synchronous shapesRef updates in handOnWaitingShapes even before useEffect arms projectSyncTimerRef", () => {
    const source = editorSource(
      "const handOnWaitingShapes = useCallback(",
      "const saveProjectShapesNowRef = useRef(",
    );
    const emitted: Array<{ shapes: WorkplaneShape[]; immediate: boolean }> = [];
    const shapesRef = { current: [box("b1", 20)] };
    const projectSyncTimerRef = { current: null as number | null };
    const owedToPageRef = { current: false };
    const projectHydratingRef = { current: false };
    const lastProjectShapesSyncRef = { current: projectShapesFingerprint(shapesRef.current) };
    const immediateProjectSaveRef = { current: false };

    const api = editorPiece<{ saveProjectShapesNow: () => void }>(
      `${source}\nreturn { saveProjectShapesNow };`,
      () => ({
        shapesRef,
        projectSyncTimerRef,
        owedToPageRef,
        projectHydratingRef,
        lastProjectShapesSyncRef,
        immediateProjectSaveRef,
        projectId: "p1",
        onProjectShapesChange: () => undefined,
        canonicalShapeList: (list: WorkplaneShape[]) => list,
        projectShapesFingerprint,
        emitProjectShapes: (shapes: WorkplaneShape[]) => {
          lastProjectShapesSyncRef.current = projectShapesFingerprint(shapes);
          owedToPageRef.current = false;
          emitted.push({ shapes, immediate: immediateProjectSaveRef.current });
        },
        flushHeldProjectShapes: () => undefined,
        finishVases: () => undefined,
        flushInputDrafts: () => undefined,
        flushServerSaveNowRef: { current: () => undefined },
        flushLiveKeyRunRef: { current: () => undefined },
        interactionHistoryFlushRef: { current: () => undefined },
        flushPendingNoteCommitRef: { current: () => undefined },
        window: globalThis,
        document,
      }),
    )();

    // Synchronous edit at t=0 (e.g. Enter/blur right before reload): neither timer nor held ref is armed yet.
    shapesRef.current = [box("b1", 61)];
    api.saveProjectShapesNow();
    expect(emitted).toHaveLength(1);
    expect(emitted[0].shapes[0].width).toBe(61);
    expect(emitted[0].immediate).toBe(true);
    expect(immediateProjectSaveRef.current).toBe(false);

    // Calling again without further changes emits nothing.
    api.saveProjectShapesNow();
    expect(emitted).toHaveLength(1);

    // Must never emit while hydrating or before initial sync.
    projectHydratingRef.current = true;
    shapesRef.current = [box("b1", 75)];
    api.saveProjectShapesNow();
    expect(emitted).toHaveLength(1);
    projectHydratingRef.current = false;
    lastProjectShapesSyncRef.current = "";
    api.saveProjectShapesNow();
    expect(emitted).toHaveLength(1);
  });

  it("wakes and flushes saveProjectShapesWhenIdle immediately on SAVE_NOW_EVENT, pagehide (even while visible), and supersede", () => {
    const page = readFileSync(path.resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    const idleStart = page.indexOf("function saveProjectShapesWhenIdle(");
    const idleEnd = page.indexOf("async function deleteProjectShapes(", idleStart);
    expect(idleStart).toBeGreaterThan(-1);
    const body = page.slice(idleStart, idleEnd);
    expect(body).toContain("immediate || typeof window === \"undefined\" || document.visibilityState === \"hidden\"");
    expect(body).toContain("window.addEventListener(SAVE_NOW_EVENT, runNow);");
    expect(body).toContain("window.addEventListener(\"pagehide\", runNow);");
    expect(body).toContain("pauseAbort.abort()");
    expect(body).toContain("waitingProjectSaveFlushes");
  });

  it.each([0, 400, 1000])("writes a design in work without a pause after the longest wait, also when packing it takes %i ms", async (pack) => {
    const page = readFileSync(path.resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    const source = page.slice(page.indexOf("const newestRequestedRevision = new Map"), page.indexOf("async function deleteProjectShapes("));
    const written: { revision: number; at: number }[] = [];
    let queue: Promise<unknown> = Promise.resolve();
    const save = editorPiece<{ request: (revision: number) => void }>(
      `${source}
return { request: (revision) => { newestRequestedRevision.set("p", revision); wakeWaitingProjectSaves("p"); chain(() => saveProjectShapesWhenIdle("p", { revision }, {})); } };`,
      () => ({
        INPUT_PAUSE_MAX_MS, SAVE_NOW_EVENT: "layerling:save-now", waitForInputPause, watchUserInput, window, document, performance,
        chain: (run: () => Promise<unknown>) => { queue = queue.catch(() => undefined).then(run); },
        saveProjectShapes: async (_id: string, entry: { revision: number }, _context: unknown, options?: { superseded?: () => boolean }) => {
          if (pack) await new Promise((resolve) => { setTimeout(resolve, pack); });
          if (options?.superseded?.()) throw new Error("Save superseded");
          written.push({ revision: entry.revision, at: performance.now() });
        },
      }),
    )();
    watchUserInput();
    const start = performance.now();
    for (let revision = 1; revision <= 60; revision += 1) {
      window.dispatchEvent(new Event("keydown"));
      save.request(revision);
      await vi.advanceTimersByTimeAsync(300);
    }
    // 18 s of a change every 0.3 s.
    expect(written.length).toBeGreaterThanOrEqual(2);
    expect(written.length).toBeLessThanOrEqual(3);
    expect(written[0].at - start).toBeLessThan(INPUT_PAUSE_MAX_MS + 1600 + pack);
  });
});
