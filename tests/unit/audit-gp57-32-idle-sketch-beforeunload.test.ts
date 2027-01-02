// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { editorSource } from "./editorPiece";

/*
 * Audit gp57-32: once the 600ms sketch draft debounce timer writes the draft to IndexedDB, sketchDraftWriteRef.current
 * must be cleared so a subsequent `layerling:save-now` (dispatched on every `beforeunload`) does not trigger a redundant
 * IndexedDB write that synchronously increments `activeDraftWrites` and forces a false "Leave site?" prompt while idle.
 */
describe("Audit gp57-32: already-saved open sketch does not re-write on beforeunload / save-now", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ["stored: save-now writes nothing more", false, 1],
    ["refused by the full storage: save-now tries it again", true, 2],
  ])("once the draft was written after its pause and was %s", async (_, refused, writes) => {
    const effectSrc = editorSource(
      "sketchDraftOpenForRef.current = projectId;",
      "}, [activeSketchWorkplane, editingSketchShapeId, projectId, sketchActive, sketchExtrudeHeight, sketchOperation, sketchProfile, sketchRevolveSettings]);",
    );
    const saveSketchDraft = vi.fn(async () => undefined);
    const deleteSketchDraft = vi.fn(async () => undefined);
    const sketchDraftOpenForRef = { current: null as string | null };
    const sketchDraftWriteRef = { current: null as (() => void) | null };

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
      () => refused,
    ) as () => void;

    try {
      // Before 600ms, the write ref is armed so an immediate beforeunload / save-now flushes the unsaved draft.
      expect(typeof sketchDraftWriteRef.current).toBe("function");

      // After 600ms, the debounced timer writes the draft to IndexedDB.
      await vi.advanceTimersByTimeAsync(600);
      expect(saveSketchDraft).toHaveBeenCalledTimes(1);

      // Save-now, as beforeunload sends it, writes again only what is not stored yet.
      sketchDraftWriteRef.current?.();
      expect(saveSketchDraft).toHaveBeenCalledTimes(writes);
    } finally {
      cleanup();
    }
  });
});
