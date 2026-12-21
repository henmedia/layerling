// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { probeBrowserStorage, storageWriteRefused } from "@/lib/saveFailureDiagnosis";

const originalIndexedDB = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
const originalStorage = Object.getOwnPropertyDescriptor(Navigator.prototype, "storage");

afterEach(() => {
  vi.useRealTimers();
  if (originalIndexedDB) {
    Object.defineProperty(globalThis, "indexedDB", originalIndexedDB);
  } else {
    delete (globalThis as { indexedDB?: unknown }).indexedDB;
  }
  if (originalStorage) {
    Object.defineProperty(Navigator.prototype, "storage", originalStorage);
  } else {
    delete (Navigator.prototype as { storage?: unknown }).storage;
  }
});

describe("Audit gp24-04: probeBrowserStorage on refused storage and failing IDB puts", () => {
  it("resolves cleanly when accessing indexedDB or navigator.storage throws synchronously (SecurityError)", async () => {
    const securityError = new DOMException("The operation is insecure.", "SecurityError");
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      get() {
        throw securityError;
      },
    });
    Object.defineProperty(Navigator.prototype, "storage", {
      configurable: true,
      get() {
        throw securityError;
      },
    });

    const probe = await probeBrowserStorage();
    expect(probe.usage).toBeUndefined();
    expect(probe.quota).toBeUndefined();
    expect(probe.indexedDbWrite).toContain("failed,");
    expect(probe.indexedDbWrite).toContain("SecurityError");
    expect(storageWriteRefused(probe)).toBe(false);
  });

  it("resolves cleanly when navigator.storage.estimate() or persisted() throws synchronously", async () => {
    Object.defineProperty(Navigator.prototype, "storage", {
      configurable: true,
      value: {
        estimate() {
          throw new DOMException("Blocked", "SecurityError");
        },
        persisted() {
          throw new DOMException("Blocked", "SecurityError");
        },
      },
    });
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: undefined,
    });

    const probe = await probeBrowserStorage();
    expect(probe.usage).toBeUndefined();
    expect(probe.persisted).toBeUndefined();
    expect(probe.indexedDbWrite).toBe("not available");
  });

  it("preserves the put request's QuotaExceededError when transaction.onerror fires while transaction.error is still null", async () => {
    const quota = new DOMException("Storage quota exceeded", "QuotaExceededError");
    const close = vi.fn();
    const fakeDb = {
      close,
      objectStoreNames: { contains: () => true },
      transaction: vi.fn(() => {
        const tx = {
          error: null as DOMException | null,
          oncomplete: null as null | (() => void),
          onerror: null as null | ((event: Event) => void),
          onabort: null as null | (() => void),
          objectStore: () => ({
            put: () => {
              const putReq = {
                error: null as DOMException | null,
                onerror: null as null | ((event: Event) => void),
              };
              queueMicrotask(() => {
                // Per IndexedDB spec, request.error is set and error bubbles to transaction.onerror
                // BEFORE transaction aborts and populates transaction.error.
                putReq.error = quota;
                const event = { target: putReq } as unknown as Event;
                putReq.onerror?.(event);
                tx.onerror?.(event);
                tx.error = quota;
                tx.onabort?.();
              });
              return putReq;
            },
          }),
        };
        return tx;
      }),
    } as unknown as IDBDatabase;
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: {
        open: vi.fn(() => {
          const req = {
            result: fakeDb,
            error: null,
            onsuccess: null as null | (() => void),
            onerror: null as null | (() => void),
            onblocked: null as null | (() => void),
            onupgradeneeded: null as null | (() => void),
          };
          queueMicrotask(() => req.onsuccess?.());
          return req;
        }),
      },
    });

    const probe = await probeBrowserStorage();
    expect(probe.indexedDbWrite).toContain("QuotaExceededError");
    expect(probe.indexedDbWrite).toContain("Storage quota exceeded");
    expect(probe.indexedDbWrite).not.toContain("(no error given)");
    expect(close).toHaveBeenCalled();
  });

  it("caps hung storage.estimate, storage.persisted, and indexedDB.open to a single 5 s window in parallel", async () => {
    vi.useFakeTimers();
    const never = <T,>() => new Promise<T>(() => {});
    Object.defineProperty(Navigator.prototype, "storage", {
      configurable: true,
      value: {
        estimate: () => never<StorageEstimate>(),
        persisted: () => never<boolean>(),
      },
    });
    const close = vi.fn();
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: {
        open: vi.fn(() => ({
          result: { close } as unknown as IDBDatabase,
          error: null,
          onsuccess: null,
          onerror: null,
          onblocked: null,
          onupgradeneeded: null,
        })),
      },
    });

    const pending = probeBrowserStorage();
    await vi.advanceTimersByTimeAsync(5000);
    const probe = await pending;
    expect(probe.indexedDbWrite).toBe("no answer within 5 s");
    expect(probe.usage).toBeUndefined();
    expect(probe.persisted).toBeUndefined();
  });

  it("still reports full storage figures and ok writes on healthy storage", async () => {
    const MB = 1024 * 1024;
    Object.defineProperty(Navigator.prototype, "storage", {
      configurable: true,
      value: {
        estimate: async () => ({ usage: 50 * MB, quota: 1024 * MB, usageDetails: { indexedDB: 40 * MB } }),
        persisted: async () => true,
      },
    });
    const close = vi.fn();
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: {
        open: vi.fn(() => {
          const fakeDb = {
            close,
            objectStoreNames: { contains: () => true },
            transaction: () => {
              const tx = {
                error: null,
                oncomplete: null as null | (() => void),
                onerror: null,
                onabort: null,
                objectStore: () => ({ put: () => ({ error: null, onerror: null }) }),
              };
              queueMicrotask(() => tx.oncomplete?.());
              return tx;
            },
          };
          const req = { result: fakeDb, error: null, onsuccess: null as null | (() => void), onerror: null, onblocked: null, onupgradeneeded: null };
          queueMicrotask(() => req.onsuccess?.());
          return req;
        }),
      },
    });

    const probe = await probeBrowserStorage();
    expect(probe.usage).toBe(50 * MB);
    expect(probe.quota).toBe(1024 * MB);
    expect(probe.indexedDb).toBe(40 * MB);
    expect(probe.persisted).toBe(true);
    expect(probe.indexedDbWrite).toBe("ok");
    expect(storageWriteRefused(probe)).toBe(false);
    expect(close).toHaveBeenCalledTimes(1);
  });
});
