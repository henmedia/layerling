// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FontManagerPanel } from "@/components/workplane/FontManagerPanel";
import {
  deleteStoredCustomFont,
  loadStoredCustomFonts,
  onStoredCustomFontsChanged,
  storeCustomFont,
  storedCustomFonts,
} from "@/lib/customFontStore";
import { customFontEntry, resetCustomFontsForTests } from "@/lib/textFonts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type StoredRow = { id: string; name: string; addedAt: number; data: FontData };

function makeValidFontData(name: string): FontData {
  return {
    glyphs: {
      A: { ha: 600, x_min: 0, x_max: 600, o: "m 0 0 l 600 0 l 300 700" },
      " ": { ha: 300, x_min: 0, x_max: 0, o: "" },
    },
    familyName: name,
    ascender: 800,
    descender: -200,
    underlinePosition: -100,
    underlineThickness: 50,
    boundingBox: { xMin: 0, yMin: -200, xMax: 600, yMax: 800 },
    resolution: 1000,
    original_font_information: { format: 0, fullName: name },
    outlinesChecked: 2,
  } as unknown as FontData;
}

function makeFontId(index: number) {
  return `custom:${index.toString(16).padStart(16, "0")}`;
}

function createCountingFontIndexedDb(
  rows = new Map<string, StoredRow>(),
  options: { withGetAllKeys?: boolean } = { withGetAllKeys: true },
) {
  let opens = 0;
  let getAllCalls = 0;
  let getAllKeysCalls = 0;
  let getCalls = 0;
  let deserializedRecords = 0;

  const factory = {
    rows,
    get opens() { return opens; },
    get getAllCalls() { return getAllCalls; },
    get getAllKeysCalls() { return getAllKeysCalls; },
    get getCalls() { return getCalls; },
    get deserializedRecords() { return deserializedRecords; },
    resetCounters() {
      opens = 0;
      getAllCalls = 0;
      getAllKeysCalls = 0;
      getCalls = 0;
      deserializedRecords = 0;
    },
    open: () => {
      opens += 1;
      const openReq: {
        result?: unknown;
        error: Error | null;
        onupgradeneeded?: () => void;
        onsuccess?: () => void;
        onerror?: () => void;
        onblocked?: () => void;
      } = { error: null };
      queueMicrotask(() => {
        const db = {
          objectStoreNames: { contains: () => true },
          createObjectStore: () => ({}),
          close: () => undefined,
          transaction: () => {
            let pending = 0;
            const tx: {
              error: Error | null;
              oncomplete?: () => void;
              onerror?: () => void;
              onabort?: () => void;
              objectStore: () => unknown;
            } = {
              error: null,
              objectStore: () => {
                const runReq = <T>(produce: () => T) => {
                  pending += 1;
                  const req: { result?: T; onsuccess?: () => void; onerror?: () => void } = {};
                  queueMicrotask(() => {
                    req.result = produce();
                    req.onsuccess?.();
                    pending -= 1;
                    if (pending === 0) tx.oncomplete?.();
                  });
                  return req;
                };
                const base = {
                  getAll: () => runReq(() => {
                    getAllCalls += 1;
                    const values = [...rows.values()];
                    deserializedRecords += values.length;
                    return values;
                  }),
                  put: (value: StoredRow) => runReq(() => {
                    rows.set(value.id, value);
                    return value.id;
                  }),
                  delete: (id: string) => runReq(() => {
                    rows.delete(id);
                    return undefined;
                  }),
                };
                if (!options.withGetAllKeys) return base;
                return {
                  ...base,
                  getAllKeys: () => runReq(() => {
                    getAllKeysCalls += 1;
                    return [...rows.keys()];
                  }),
                  get: (id: string) => runReq(() => {
                    getCalls += 1;
                    const found = rows.get(id);
                    if (found) deserializedRecords += 1;
                    return found;
                  }),
                };
              },
            };
            return tx;
          },
        };
        openReq.result = db;
        openReq.onsuccess?.();
      });
      return openReq;
    },
  };
  return factory;
}

class FakeBroadcastChannel {
  static instances = new Set<FakeBroadcastChannel>();
  onmessage: ((event: MessageEvent) => void) | null = null;
  closed = false;
  constructor(public readonly name: string) {
    FakeBroadcastChannel.instances.add(this);
  }
  postMessage(data: unknown) {
    if (this.closed) return;
    for (const peer of [...FakeBroadcastChannel.instances]) {
      if (peer === this || peer.closed || peer.name !== this.name) continue;
      queueMicrotask(() => {
        if (!peer.closed) peer.onmessage?.({ data } as MessageEvent);
      });
    }
  }
  close() {
    this.closed = true;
    FakeBroadcastChannel.instances.delete(this);
  }
}

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  FakeBroadcastChannel.instances.clear();
  resetCustomFontsForTests();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function flush() {
  for (let i = 0; i < 8; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

describe("Audit gp33-15: customFontStore and FontManagerPanel IDB read amplification", () => {
  it("does not trigger O(N^2) FontData deserializations when FontManagerPanel opens with unregistered stored fonts", async () => {
    const N = 8;
    const rows = new Map<string, StoredRow>();
    for (let i = 0; i < N; i += 1) {
      const id = makeFontId(i + 1);
      const name = `Font ${String(i + 1).padStart(2, "0")}`;
      rows.set(id, { id, name, addedAt: 1_700_000_000_000 + i, data: makeValidFontData(name) });
    }
    const db = createCountingFontIndexedDb(rows, { withGetAllKeys: false });
    vi.stubGlobal("indexedDB", db);
    vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    cleanups.push(() => {
      act(() => root.unmount());
      host.remove();
    });

    await act(async () => {
      root.render(createElement(FontManagerPanel, {
        canApply: false,
        loadRuntime: async () => ({} as never),
        onUse: () => undefined,
        onNotice: () => undefined,
        onClose: () => undefined,
      }));
      await flush();
    });

    // All N fonts must be registered and displayed as stored.
    for (let i = 0; i < N; i += 1) {
      expect(customFontEntry(makeFontId(i + 1))?.complete).toBe(true);
    }
    // Before fix: 1 (storedCustomFonts) + 1 (registerStoredFonts) + N (onCustomFontsChanged -> refresh -> storedCustomFonts) = 10 getAll calls (80 records)!
    // After fix: 1 getAll call (N records).
    expect(db.getAllCalls).toBe(1);
    expect(db.deserializedRecords).toBe(N);
  });

  it("avoids deserializing FontData on repeated storedCustomFonts() calls and does not retry permanently corrupt records", async () => {
    const rows = new Map<string, StoredRow>();
    const good1 = makeFontId(1);
    const good2 = makeFontId(2);
    const broken = makeFontId(99);
    rows.set(good1, { id: good1, name: "Alpha", addedAt: 100, data: makeValidFontData("Alpha") });
    rows.set(good2, { id: good2, name: "Beta", addedAt: 200, data: makeValidFontData("Beta") });
    rows.set(broken, { id: broken, name: "Corrupt", addedAt: 300, data: { glyphs: {} } as unknown as FontData });

    const db = createCountingFontIndexedDb(rows, { withGetAllKeys: true });
    vi.stubGlobal("indexedDB", db);

    const first = await storedCustomFonts();
    expect(first.map((f) => [f.id, f.name, f.addedAt])).toEqual([
      [good1, "Alpha", 100],
      [good2, "Beta", 200],
      [broken, "Corrupt", 300],
    ]);
    expect(customFontEntry(good1)?.complete).toBe(true);
    expect(customFontEntry(good2)?.complete).toBe(true);
    expect(customFontEntry(broken)).toBeNull();
    // First call deserializes each record at most once (never a second full getAll).
    expect(db.deserializedRecords).toBeLessThanOrEqual(3);

    db.resetCounters();
    // Repeated refreshes (e.g. panel reopen, MCP list_fonts) must deserialize 0 FontData records,
    // even though the corrupt entry stays incomplete in textFonts.
    const second = await storedCustomFonts();
    const third = await storedCustomFonts();
    expect(second).toEqual(first);
    expect(third).toEqual(first);
    expect(db.getAllCalls).toBe(0);
    expect(db.deserializedRecords).toBe(0);
  });

  it("does not self-echo BroadcastChannel into a full IDB read on local storeCustomFont/deleteStoredCustomFont, while still updating in-tab listeners without BroadcastChannel", async () => {
    const rows = new Map<string, StoredRow>();
    const existingId = makeFontId(1);
    const addedId = makeFontId(2);
    rows.set(existingId, { id: existingId, name: "Alpha", addedAt: 100, data: makeValidFontData("Alpha") });

    const db = createCountingFontIndexedDb(rows, { withGetAllKeys: true });
    vi.stubGlobal("indexedDB", db);
    vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);

    await loadStoredCustomFonts();
    await flush();
    db.resetCounters();

    await storeCustomFont({ id: addedId, name: "Beta", data: makeValidFontData("Beta") });
    await flush();
    // Only the single put transaction should open IDB; followOtherTabs must NOT self-echo and re-read IDB.
    expect(db.opens).toBe(1);
    expect(db.getAllCalls).toBe(0);
    expect(db.deserializedRecords).toBe(0);

    db.resetCounters();
    await deleteStoredCustomFont(addedId);
    await flush();
    expect(db.opens).toBe(1);
    expect(db.getAllCalls).toBe(0);
    expect(db.deserializedRecords).toBe(0);

    // Even when BroadcastChannel is missing, in-tab listeners registered via onStoredCustomFontsChanged still fire on store/delete.
    vi.stubGlobal("BroadcastChannel", undefined);
    const localChanges = vi.fn();
    const stop = onStoredCustomFontsChanged(localChanges);
    try {
      await storeCustomFont({ id: addedId, name: "Beta", data: makeValidFontData("Beta") });
      expect(localChanges).toHaveBeenCalledTimes(1);
    } finally {
      stop();
    }
  });
});
