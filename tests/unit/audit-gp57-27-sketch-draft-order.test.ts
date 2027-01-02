// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import type { SketchDraft } from "@/lib/sketchDraftStore";

/*
 * Audit gp57-27: refutation of gp57-26 sketchDraftStore unstored tracking.
 *
 * 1. An older save whose IndexedDB open/transaction fails slowly AFTER a newer save succeeded must not
 *    overwrite the newer stored draft with the older one in `unstored` or stick `hasUnstoredSketchDrafts()`.
 * 2. Two saves in the same millisecond: if the newer save fails (stored in `unstored`) and the older save
 *    later opens IndexedDB, skips without writing (`own < carriedOut`), and resolves cleanly, it must not
 *    delete the newer unstored draft.
 * 3. Two tabs: if another tab writes a newer draft to IndexedDB while this tab holds an older draft in
 *    `unstored`, `loadSketchDraft` must return the newer stored draft and clear the stale `unstored` entry.
 */

type OpenEntry = {
  run: () => void;
  failOnPut?: boolean;
};

const stored = new Map<string, SketchDraft>();
let openings: OpenEntry[] = [];
let autoOpen = false;
let nextPutFails = false;

function installMockIndexedDB() {
  const database = (failOnPut: boolean) => ({
    close() {},
    transaction() {
      let refused = false;
      const transaction: {
        error?: unknown;
        oncomplete?: () => void;
        onabort?: () => void;
        objectStore: () => unknown;
      } = {
        objectStore: () => ({
          put: (draft: SketchDraft) => {
            if (failOnPut) {
              refused = true;
            } else {
              stored.set(draft.id, draft);
            }
          },
          delete: (id: string) => {
            stored.delete(id);
          },
          get: (id: string) => {
            const request: { result?: SketchDraft; onsuccess?: () => void } = { result: stored.get(id) };
            queueMicrotask(() => request.onsuccess?.());
            return request;
          },
        }),
      };
      const finish = () => {
        if (refused) {
          transaction.error = new DOMException("full", "QuotaExceededError");
          transaction.onabort?.();
        } else {
          transaction.oncomplete?.();
        }
      };
      setTimeout(finish, 0);
      return transaction;
    },
  });

  Object.defineProperty(globalThis, "indexedDB", {
    configurable: true,
    value: {
      open: () => {
        const failOnPut = nextPutFails;
        const request: { result?: unknown; onsuccess?: () => void } = { result: database(failOnPut) };
        const run = () => request.onsuccess?.();
        if (autoOpen) queueMicrotask(run);
        else openings.push({ run, failOnPut });
        return request;
      },
    },
  });
}

const draft = (id: string, height: number, savedAt: number) =>
  ({
    id,
    operation: "extrude",
    profile: { points: [{ id: "a", x: 0, z: 0 }], segments: [] },
    workplane: horizontalPlacementWorkplane(),
    editingId: null,
    extrudeHeight: height,
    turn: null,
    anchor: null,
    savedAt,
  }) as unknown as SketchDraft;

beforeEach(() => {
  stored.clear();
  openings = [];
  autoOpen = false;
  nextPutFails = false;
  installMockIndexedDB();
});

afterEach(() => {
  delete (globalThis as { indexedDB?: unknown }).indexedDB;
});

describe("Audit gp57-27: sketchDraftStore ordering and two-tab consistency", () => {
  it("does not let an older failing save hide a newer succeeded save in unstored", async () => {
    const drafts = await import("@/lib/sketchDraftStore");
    try {
      nextPutFails = true;
      const older = drafts.saveSketchDraft(draft("p-race1", 10, 1000));
      nextPutFails = false;
      const newer = drafts.saveSketchDraft(draft("p-race1", 20, 2000));

      // Newer opens first and stores cleanly in IDB; older opens afterwards and fails with QuotaExceededError.
      openings[1].run();
      await newer;
      expect(drafts.hasUnstoredSketchDrafts()).toBe(false);

      // Force older to fail on open/put after newer succeeded.
      openings[0].run();
      await older;

      autoOpen = true;
      expect(drafts.hasUnstoredSketchDrafts()).toBe(false);
      expect((await drafts.loadSketchDraft("p-race1"))?.extrudeHeight).toBe(20);
    } finally {
      autoOpen = true;
      await drafts.deleteSketchDraft("p-race1");
    }
  });

  it("does not let an older failing IDB open overwrite a newer stored draft", async () => {
    const drafts = await import("@/lib/sketchDraftStore");
    const openRequests: Array<{ succeed: () => void; fail: () => void }> = [];
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: {
        open: () => {
          const request: { result?: unknown; error?: unknown; onsuccess?: () => void; onerror?: () => void } = {};
          openRequests.push({
            succeed: () => {
              request.result = {
                close() {},
                transaction() {
                  const tx: { oncomplete?: () => void; objectStore: () => unknown } = {
                    objectStore: () => ({
                      put: (value: SketchDraft) => stored.set(value.id, value),
                      delete: (id: string) => stored.delete(id),
                      get: (id: string) => {
                        const req: { result?: SketchDraft; onsuccess?: () => void } = { result: stored.get(id) };
                        queueMicrotask(() => req.onsuccess?.());
                        return req;
                      },
                    }),
                  };
                  queueMicrotask(() => tx.oncomplete?.());
                  return tx;
                },
              };
              request.onsuccess?.();
            },
            fail: () => {
              request.error = new DOMException("blocked", "UnknownError");
              request.onerror?.();
            },
          });
          return request;
        },
      },
    });
    try {
      const older = drafts.saveSketchDraft(draft("p-openfail", 11, 1000));
      const newer = drafts.saveSketchDraft(draft("p-openfail", 22, 2000));
      openRequests[1].succeed();
      await newer;
      openRequests[0].fail();
      await older;

      installMockIndexedDB();
      autoOpen = true;
      expect(drafts.hasUnstoredSketchDrafts()).toBe(false);
      expect((await drafts.loadSketchDraft("p-openfail"))?.extrudeHeight).toBe(22);
    } finally {
      installMockIndexedDB();
      autoOpen = true;
      await drafts.deleteSketchDraft("p-openfail");
    }
  });

  it("does not let a skipped older save in the same millisecond delete a newer unstored draft", async () => {
    const drafts = await import("@/lib/sketchDraftStore");
    try {
      nextPutFails = false;
      const older = drafts.saveSketchDraft(draft("p-samems", 10, 5000));
      nextPutFails = true;
      const newer = drafts.saveSketchDraft(draft("p-samems", 25, 5000));

      // Newer opens first, records carriedOut, and fails with QuotaExceededError -> kept in unstored.
      openings[1].run();
      await newer;
      expect(drafts.hasUnstoredSketchDrafts()).toBe(true);

      // Older opens second, sees own < carriedOut, skips without writing, and resolves cleanly.
      openings[0].run();
      await older;

      autoOpen = true;
      expect(stored.has("p-samems")).toBe(false);
      expect(drafts.hasUnstoredSketchDrafts()).toBe(true);
      expect((await drafts.loadSketchDraft("p-samems"))?.extrudeHeight).toBe(25);
    } finally {
      autoOpen = true;
      await drafts.deleteSketchDraft("p-samems");
    }
  });

  it("prefers a newer draft written to IndexedDB by another tab over an older unstored draft", async () => {
    const drafts = await import("@/lib/sketchDraftStore");
    autoOpen = true;
    try {
      nextPutFails = true;
      await drafts.saveSketchDraft(draft("p-twotab", 15, 1000));
      expect(drafts.hasUnstoredSketchDrafts()).toBe(true);

      // Another tab writes a newer draft directly to IndexedDB.
      stored.set("p-twotab", draft("p-twotab", 40, 3000));
      nextPutFails = false;

      const loaded = await drafts.loadSketchDraft("p-twotab");
      expect(loaded?.extrudeHeight).toBe(40);
      expect(drafts.hasUnstoredSketchDrafts()).toBe(false);
    } finally {
      await drafts.deleteSketchDraft("p-twotab");
    }
  });
});
