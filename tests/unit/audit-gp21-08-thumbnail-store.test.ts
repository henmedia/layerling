import { afterEach, describe, expect, it, vi } from "vitest";
import { deleteDesignThumbnail, loadDesignThumbnails, saveDesignThumbnail } from "@/lib/designThumbnailStore";

describe("Audit gp21-08: designThumbnailStore storage failure handling", () => {
  const originalIndexedDb = globalThis.indexedDB;

  afterEach(() => {
    Object.defineProperty(globalThis, "indexedDB", { value: originalIndexedDb, configurable: true, writable: true });
  });

  it("closes a late IDBDatabase handle when open was already rejected by onblocked", async () => {
    const close = vi.fn();
    const request: {
      result: { close: ReturnType<typeof vi.fn> };
      error: Error | null;
      onsuccess: (() => void) | null;
      onerror: (() => void) | null;
      onblocked: (() => void) | null;
      onupgradeneeded: (() => void) | null;
    } = {
      result: { close },
      error: null,
      onsuccess: null,
      onerror: null,
      onblocked: null,
      onupgradeneeded: null,
    };

    Object.defineProperty(globalThis, "indexedDB", {
      value: { open: () => request },
      configurable: true,
      writable: true,
    });

    const pending = saveDesignThumbnail("p1", "data:image/png;base64,abc");
    request.onblocked?.();
    await expect(pending).rejects.toThrow("busy");

    // Once the other tab closes, the browser fires onsuccess on the same open request.
    request.onsuccess?.();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("handles synchronous indexedDB.open throws cleanly across load and delete", async () => {
    Object.defineProperty(globalThis, "indexedDB", {
      value: {
        open: () => {
          throw new DOMException("Storage disabled", "SecurityError");
        },
      },
      configurable: true,
      writable: true,
    });

    expect(await loadDesignThumbnails()).toEqual(new Map());
    await expect(deleteDesignThumbnail("p1")).resolves.toBeUndefined();
    await expect(saveDesignThumbnail("p1", "data:image/png;base64,abc")).rejects.toThrow("Storage disabled");
  });
});
