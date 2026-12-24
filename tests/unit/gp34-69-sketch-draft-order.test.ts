import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptySketchProfile } from "@/lib/editorSketchCad";
import type { SketchDraft } from "@/lib/sketchDraftStore";

/* GP34: a sketch cancelled while its draft was still being written came back with the next reload. */
type Opening = () => void;
let openings: Opening[];
let kept: Map<string, SketchDraft>;
let failures: Opening[];

/** A database that opens when the test says so, one connection after the other or not. */
function fakeIndexedDb() {
  return {
    open: () => {
      const request: Record<string, unknown> = {};
      const store = {
        put: (draft: SketchDraft) => void kept.set(draft.id, draft),
        delete: (id: string) => void kept.delete(id),
        get: (id: string) => {
          const asked: { result?: SketchDraft; onsuccess?: () => void } = { result: kept.get(id) };
          queueMicrotask(() => asked.onsuccess?.());
          return asked;
        },
      };
      request.result = {
        close: () => undefined,
        transaction: () => {
          const transaction: { objectStore: () => typeof store; oncomplete?: () => void } = { objectStore: () => store };
          setTimeout(() => transaction.oncomplete?.(), 0);
          return transaction;
        },
      };
      openings.push(() => (request.onsuccess as () => void)());
      failures.push(() => (request.onerror as () => void)());
      return request;
    },
  };
}
const draft = (id: string, x: number) => ({ id, operation: "extrude", profile: { ...emptySketchProfile(), points: [{ id: "p", x, z: 0 }] }, savedAt: x }) as unknown as SketchDraft;

beforeEach(() => {
  openings = [];
  failures = [];
  kept = new Map();
  vi.stubGlobal("indexedDB", fakeIndexedDb());
});
afterEach(() => vi.unstubAllGlobals());

describe("the draft of an open sketch (gp34-69)", () => {
  it("stays away once the sketch is closed, whichever connection opens first", async () => {
    const { deleteSketchDraft, loadSketchDraft, saveSketchDraft } = await import("@/lib/sketchDraftStore");
    const saved = saveSketchDraft(draft("one", 1));
    const deleted = deleteSketchDraft("one");
    openings[1]();
    await deleted;
    openings[0]();
    await saved;
    const loaded = loadSketchDraft("one");
    openings[2]();
    expect(await loaded).toBeNull();
  });

  it("is the newest one, and one design's does not hold back another's", async () => {
    const { deleteSketchDraft, saveSketchDraft } = await import("@/lib/sketchDraftStore");
    const writes = [saveSketchDraft(draft("a", 1)), saveSketchDraft(draft("a", 2)), saveSketchDraft(draft("b", 3)), deleteSketchDraft("c")];
    [1, 3, 2, 0].forEach((index) => openings[index]());
    await Promise.all(writes);
    expect(kept.get("a")?.savedAt).toBe(2);
    expect(kept.get("b")?.savedAt).toBe(3);
    // In the usual order every one is written.
    const next = [saveSketchDraft(draft("a", 4)), saveSketchDraft(draft("a", 5))];
    openings[4]();
    openings[5]();
    await Promise.all(next);
    expect(kept.get("a")?.savedAt).toBe(5);
  });

  it("is written when the page is left, though a later save was asked for and never came to it", async () => {
    const { deleteSketchDraft, saveSketchDraft } = await import("@/lib/sketchDraftStore");
    // The tab hidden, then the page left: two saves right after each other, the second cut off with the page.
    const first = saveSketchDraft(draft("leave", 1));
    void saveSketchDraft(draft("leave", 2));
    openings[0]();
    await first;
    expect(kept.get("leave")?.savedAt).toBe(1);
    // Or the second fails.
    const writes = [saveSketchDraft(draft("fail", 3)), saveSketchDraft(draft("fail", 4))];
    failures[3]();
    openings[2]();
    await Promise.all(writes);
    expect(kept.get("fail")?.savedAt).toBe(3);
    // A sketch opened after one was cancelled: the late deletion does not take its draft.
    const later = [deleteSketchDraft("again"), saveSketchDraft(draft("again", 5))];
    openings[5]();
    openings[4]();
    await Promise.all(later);
    expect(kept.get("again")?.savedAt).toBe(5);
  });

  it("keeps a sketch of notes alone", async () => {
    const { sketchHasWork } = await import("@/lib/sketchDraftStore");
    expect(sketchHasWork({ ...emptySketchProfile(), notes: [{ id: "n", text: "hole here", x: 0, z: 0 }] })).toBe(true);
    expect(sketchHasWork({ ...emptySketchProfile(), notes: [] })).toBe(false);
  });
});
