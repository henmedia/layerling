// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import * as drafts from "@/lib/sketchDraftStore";
import type { SketchDraft } from "@/lib/sketchDraftStore";

/*
 * An open sketch is no body yet: as another design opens in its place, its draft is all there is of it. A full storage
 * refused the draft without a word, and back in the design the sketch was gone, or an older state of it came.
 */
const stored = new Map<string, SketchDraft>();
let full = false;

beforeEach(() => {
  stored.clear();
  full = false;
  const database = () => ({
    close() {},
    transaction() {
      const transaction: { error?: unknown; oncomplete?: () => void; onabort?: () => void; objectStore: () => unknown } = {
        objectStore: () => ({
          put: (draft: SketchDraft) => { if (!full) stored.set(draft.id, draft); else refused = true; },
          delete: (id: string) => void stored.delete(id),
          get: (id: string) => {
            const request: { result?: SketchDraft; onsuccess?: () => void } = { result: stored.get(id) };
            queueMicrotask(() => request.onsuccess?.());
            return request;
          },
        }),
      };
      let refused = false;
      setTimeout(() => {
        if (!refused) return transaction.oncomplete?.();
        transaction.error = new DOMException("full", "QuotaExceededError");
        transaction.onabort?.();
      }, 0);
      return transaction;
    },
  });
  Object.defineProperty(globalThis, "indexedDB", {
    configurable: true,
    value: {
      open: () => {
        const request: { result?: unknown; onsuccess?: () => void } = { result: database() };
        setTimeout(() => request.onsuccess?.(), 0);
        return request;
      },
    },
  });
});
afterEach(async () => {
  await drafts.deleteSketchDraft("p1");
  delete (globalThis as { indexedDB?: unknown }).indexedDB;
});

const draft = (height: number) => ({
  id: "p1", operation: "extrude", profile: { points: [{ id: "a", x: 0, z: 0 }], segments: [] }, workplane: horizontalPlacementWorkplane(),
  editingId: null, extrudeHeight: height, turn: null, anchor: null, savedAt: height,
}) as unknown as SketchDraft;

describe("the open sketch of a design where the browser's storage is full", () => {
  it("comes back when the design is opened again in this page, in its newest state", async () => {
    await drafts.saveSketchDraft(draft(1));
    full = true;
    await drafts.saveSketchDraft(draft(2));
    expect((await drafts.loadSketchDraft("p1"))?.extrudeHeight).toBe(2);
    expect(drafts.hasUnstoredSketchDrafts()).toBe(true);
  });

  it("is stored alone once there is room, and is gone once the sketch is finished", async () => {
    full = true;
    await drafts.saveSketchDraft(draft(2));
    full = false;
    await drafts.saveSketchDraft(draft(3));
    expect(drafts.hasUnstoredSketchDrafts()).toBe(false);
    expect((await drafts.loadSketchDraft("p1"))?.extrudeHeight).toBe(3);
    full = true;
    await drafts.saveSketchDraft(draft(4));
    await drafts.deleteSketchDraft("p1");
    expect(drafts.hasUnstoredSketchDrafts()).toBe(false);
    expect(await drafts.loadSketchDraft("p1")).toBeNull();
  });

  it("does not come back where the sketch was finished while its draft was being refused", async () => {
    full = true;
    const refused = drafts.saveSketchDraft(draft(2));
    await drafts.deleteSketchDraft("p1");
    await refused;
    expect(drafts.hasUnstoredSketchDrafts()).toBe(false);
    expect(await drafts.loadSketchDraft("p1")).toBeNull();
  });
});
