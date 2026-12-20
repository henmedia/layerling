// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SafeModeScreen } from "@/components/SafeModeErrorBoundary";
import { probeBrowserStorage } from "@/lib/saveFailureDiagnosis";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const originalIndexedDB = globalThis.indexedDB;
const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  Object.defineProperty(globalThis, "indexedDB", {
    value: originalIndexedDB,
    configurable: true,
    writable: true,
  });
  vi.useRealTimers();
});

async function flushMicrotasks() {
  for (let i = 0; i < 6; i += 1) await Promise.resolve();
}

function installMockIndexedDB(mode: "blocked-then-success" | "hang-then-success") {
  const close = vi.fn();
  const transaction = vi.fn(() => {
    throw new Error("transaction must not start on a late handle");
  });
  const fakeDb = {
    close,
    objectStoreNames: { contains: () => true },
    transaction,
  } as unknown as IDBDatabase;
  let lastRequest: {
    result: IDBDatabase;
    error: null;
    onsuccess: null | (() => void);
    onerror: null | (() => void);
    onblocked: null | (() => void);
    onupgradeneeded: null | (() => void);
  } | null = null;
  const open = vi.fn(() => {
    const request = {
      result: fakeDb,
      error: null,
      onsuccess: null as null | (() => void),
      onerror: null as null | (() => void),
      onblocked: null as null | (() => void),
      onupgradeneeded: null as null | (() => void),
    };
    lastRequest = request;
    if (mode === "blocked-then-success") {
      queueMicrotask(() => {
        request.onblocked?.();
        queueMicrotask(() => {
          request.onsuccess?.();
        });
      });
    }
    return request as unknown as IDBOpenDBRequest;
  });
  Object.defineProperty(globalThis, "indexedDB", {
    value: { open } as unknown as IDBFactory,
    configurable: true,
    writable: true,
  });
  return {
    close,
    transaction,
    open,
    fireLateSuccess: () => lastRequest?.onsuccess?.(),
  };
}

describe("Audit gp23-04: remaining direct indexedDB.open callers close late handles", () => {
  it("SafeModeScreen closes late IDBDatabase handle opened after onblocked", async () => {
    const { close, transaction } = installMockIndexedDB("blocked-then-success");

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    cleanups.push(() => {
      act(() => root.unmount());
      host.remove();
    });

    act(() => {
      root.render(createElement(SafeModeScreen, {
        error: new Error("Boom"),
        projectId: "proj-1",
        projectName: "Test",
        onGoToDashboard: () => {},
      }));
    });

    const downloadBtn = host.querySelector<HTMLButtonElement>("button.primary");
    expect(downloadBtn).not.toBeNull();
    await act(async () => {
      downloadBtn!.click();
      await flushMicrotasks();
    });

    expect(close).toHaveBeenCalledTimes(1);
    expect(transaction).not.toHaveBeenCalled();
  });

  it("probeBrowserStorage closes late IDBDatabase handle after onblocked without writing", async () => {
    const { close, transaction } = installMockIndexedDB("blocked-then-success");

    const probe = await probeBrowserStorage();
    await flushMicrotasks();

    expect(probe.indexedDbWrite).toBe("blocked");
    expect(close).toHaveBeenCalledTimes(1);
    expect(transaction).not.toHaveBeenCalled();
  });

  it("probeBrowserStorage closes late IDBDatabase handle that opens after the 5 s timeout without writing", async () => {
    vi.useFakeTimers();
    const { close, transaction, fireLateSuccess } = installMockIndexedDB("hang-then-success");

    const pending = probeBrowserStorage();
    await vi.advanceTimersByTimeAsync(5000);
    const probe = await pending;

    expect(probe.indexedDbWrite).toBe("no answer within 5 s");
    fireLateSuccess();
    expect(close).toHaveBeenCalledTimes(1);
    expect(transaction).not.toHaveBeenCalled();
  });

  it("probeBrowserStorage still reports ok and closes the handle on a normal write", async () => {
    const close = vi.fn();
    const put = vi.fn();
    const fakeDb = {
      close,
      objectStoreNames: { contains: () => true },
      transaction: vi.fn(() => {
        const tx = {
          objectStore: () => ({ put }),
          oncomplete: null as null | (() => void),
          onerror: null as null | (() => void),
          onabort: null as null | (() => void),
          error: null,
        };
        queueMicrotask(() => tx.oncomplete?.());
        return tx;
      }),
    } as unknown as IDBDatabase;
    Object.defineProperty(globalThis, "indexedDB", {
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
      } as unknown as IDBFactory,
      configurable: true,
      writable: true,
    });

    const probe = await probeBrowserStorage();
    expect(probe.indexedDbWrite).toBe("ok");
    expect(put).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
  });
});
