// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { storedCustomFonts } from "@/lib/customFontStore";
import { listFileBackups } from "@/lib/fileBackups";
import { listMyShapes } from "@/lib/myShapes";
import { loadSketchDraft } from "@/lib/sketchDraftStore";

const originalIndexedDB = globalThis.indexedDB;

afterEach(() => {
  Object.defineProperty(globalThis, "indexedDB", {
    value: originalIndexedDB,
    configurable: true,
    writable: true,
  });
});

function mockBlockedThenSuccessIndexedDB() {
  const close = vi.fn();
  const fakeDb = {
    close,
    objectStoreNames: { contains: () => true },
    transaction: vi.fn(),
  } as unknown as IDBDatabase;
  const open = vi.fn(() => {
    const request = {
      result: fakeDb,
      error: null,
      onsuccess: null as null | (() => void),
      onerror: null as null | (() => void),
      onblocked: null as null | (() => void),
      onupgradeneeded: null as null | (() => void),
    };
    queueMicrotask(() => {
      request.onblocked?.();
      // Later, after the blocking tab closes, the browser still fires onsuccess.
      queueMicrotask(() => {
        request.onsuccess?.();
      });
    });
    return request as unknown as IDBOpenDBRequest;
  });
  Object.defineProperty(globalThis, "indexedDB", {
    value: { open } as unknown as IDBFactory,
    configurable: true,
    writable: true,
  });
  return { close, open };
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

describe("audit gp22-02: IndexedDB stores close late handle opened after onblocked", () => {
  it("fileBackups closes late IDBDatabase handle after onblocked", async () => {
    const { close } = mockBlockedThenSuccessIndexedDB();
    await listFileBackups().catch(() => undefined);
    await flushMicrotasks();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("myShapes closes late IDBDatabase handle after onblocked", async () => {
    const { close } = mockBlockedThenSuccessIndexedDB();
    await expect(listMyShapes()).rejects.toThrow(/busy in another tab/i);
    await flushMicrotasks();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("customFontStore closes late IDBDatabase handle after onblocked", async () => {
    const { close } = mockBlockedThenSuccessIndexedDB();
    await storedCustomFonts().catch(() => undefined);
    await flushMicrotasks();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("sketchDraftStore closes late IDBDatabase handle after onblocked", async () => {
    const { close } = mockBlockedThenSuccessIndexedDB();
    await loadSketchDraft("draft-1").catch(() => undefined);
    await flushMicrotasks();
    expect(close).toHaveBeenCalledTimes(1);
  });
});
