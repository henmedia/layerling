// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { editorSource } from "./editorPiece";

/*
 * Audit gp57-40: an unstored sketch draft in another design must not keep the current design's
 * already-stored sketch armed in `sketchDraftWriteRef`, or leaving the page after that other
 * design is removed still triggers a redundant write and blocks `beforeunload`.
 */
describe("Audit gp57-40: sketchDraftWriteRef checks unstored draft state per design", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.resetModules();
  });

  it("clears sketchDraftWriteRef for p1 when p1 stored cleanly even while another design p2 is unstored", async () => {
    const effectSrc = editorSource(
      "sketchDraftOpenForRef.current = projectId;",
      "}, [activeSketchWorkplane, editingSketchShapeId, projectId, sketchActive, sketchExtrudeHeight, sketchOperation, sketchProfile, sketchRevolveSettings]);",
    );
    const saveSketchDraft = vi.fn(async () => undefined);
    const deleteSketchDraft = vi.fn(async () => undefined);
    const sketchDraftOpenForRef = { current: null as string | null };
    const sketchDraftWriteRef = { current: null as (() => void) | null };
    const unstoredIds = new Set(["other-design"]);

    const runner = new Function(
      "projectId",
      "sketchDraftOpenForRef",
      "sketchDraftWriteRef",
      "sketchHasWork",
      "sketchProfile",
      "deleteSketchDraft",
      "saveSketchDraft",
      "sketchOperation",
      "activeSketchWorkplane",
      "editingSketchShapeId",
      "sketchRevolveSettings",
      "sketchExtrudeHeight",
      "sketchEditTurnRef",
      "sketchEditAnchorRef",
      "sketchOperationSwitchRef",
      "hasUnstoredSketchDrafts",
      effectSrc,
    );
    const cleanup = runner(
      "p1",
      sketchDraftOpenForRef,
      sketchDraftWriteRef,
      () => true,
      { points: [{ id: "a", x: 0, z: 0 }], segments: [] },
      deleteSketchDraft,
      saveSketchDraft,
      "extrude",
      horizontalPlacementWorkplane(),
      null,
      {},
      10,
      { current: null },
      { current: null },
      { current: null },
      (id?: string) => (id === undefined ? unstoredIds.size > 0 : unstoredIds.has(id)),
    ) as () => void;

    try {
      await vi.advanceTimersByTimeAsync(600);
      expect(saveSketchDraft).toHaveBeenCalledTimes(1);
      // p1 itself stored cleanly, so save-now must not re-write p1 even though another design is unstored.
      sketchDraftWriteRef.current?.();
      expect(saveSketchDraft).toHaveBeenCalledTimes(1);
    } finally {
      cleanup();
    }
  });

  it("tracks unstored sketch drafts per design id in sketchDraftStore", async () => {
    const store = await import("@/lib/sketchDraftStore");
    const draftOf = (id: string) => ({
      id,
      operation: "extrude" as const,
      profile: { points: [{ id: "p0", x: 0, z: 0 }], segments: [] },
      workplane: horizontalPlacementWorkplane(),
      editingId: null,
      turn: null,
      anchor: null,
      savedAt: Date.now(),
    });
    // Without IndexedDB in jsdom, saveSketchDraft fails and keeps the draft in `unstored`.
    await store.saveSketchDraft(draftOf("design-a"));
    expect(store.hasUnstoredSketchDrafts("design-a")).toBe(true);
    expect(store.hasUnstoredSketchDrafts("design-b")).toBe(false);
    expect(store.hasUnstoredSketchDrafts()).toBe(true);

    await store.deleteSketchDraft("design-a");
    expect(store.hasUnstoredSketchDrafts("design-a")).toBe(false);
    expect(store.hasUnstoredSketchDrafts()).toBe(false);
  });
});
