// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadStoredCustomFonts, onStoredCustomFontsChanged } from "@/lib/customFontStore";
import { loadDesignThumbnails } from "@/lib/designThumbnailStore";
import { listFileBackups } from "@/lib/fileBackups";
import { loadSketchDraft } from "@/lib/sketchDraftStore";
import { listMyShapes } from "@/lib/myShapes";

const originalIndexedDB = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  if (originalIndexedDB) {
    Object.defineProperty(globalThis, "indexedDB", originalIndexedDB);
  } else {
    delete (globalThis as { indexedDB?: unknown }).indexedDB;
  }
});

function stubHungIndexedDB() {
  const close = vi.fn();
  const requests: Array<{ onsuccess: null | (() => void); result: { close: typeof close } }> = [];
  vi.stubGlobal("indexedDB", {
    open: vi.fn(() => {
      const req = {
        result: { close, onversionchange: null as null | (() => void) },
        error: null,
        onsuccess: null as null | (() => void),
        onerror: null as null | (() => void),
        onblocked: null as null | (() => void),
        onupgradeneeded: null as null | (() => void),
      };
      requests.push(req);
      return req;
    }),
  });
  return { close, requests };
}

describe("Audit gp45-04: hung or refused secondary IndexedDB stores settle cleanly and close late handles", () => {
  it("times out hung indexedDB.open across all 5 secondary stores and closes late handles", async () => {
    vi.useFakeTimers();
    const { close, requests } = stubHungIndexedDB();

    const fonts = loadStoredCustomFonts();
    const thumbs = loadDesignThumbnails();
    const backups = listFileBackups();
    const draft = loadSketchDraft("proj-1");
    const shapesResult = expect(listMyShapes()).rejects.toThrow(/busy in another tab/i);

    await vi.advanceTimersByTimeAsync(15_000);

    await expect(fonts).resolves.toBeUndefined();
    await expect(thumbs).resolves.toEqual(new Map());
    await expect(backups).resolves.toEqual([]);
    await expect(draft).resolves.toBeNull();
    await shapesResult;

    expect(requests).toHaveLength(5);
    for (const req of requests) req.onsuccess?.();
    expect(close).toHaveBeenCalledTimes(5);
  });

  it("does not throw when indexedDB getter throws SecurityError during customFontStore broadcast", async () => {
    let channelRef: { onmessage: ((event: { data: unknown }) => void) | null } | null = null;
    class FakeChannel {
      onmessage: ((event: { data: unknown }) => void) | null = null;
      constructor() {
        channelRef = this;
      }
      close() {}
    }
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      get() {
        throw new DOMException("Storage access denied", "SecurityError");
      },
    });
    const onChanged = vi.fn();
    const stop = onStoredCustomFontsChanged(onChanged);
    expect(channelRef?.onmessage).toBeTypeOf("function");
    expect(() => channelRef!.onmessage!({ data: { type: "changed", sender: "other-tab", id: "custom-1" } })).not.toThrow();
    expect(onChanged).toHaveBeenCalledTimes(1);
    stop();
  });
});
