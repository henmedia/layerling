// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SafeModeScreen } from "@/components/SafeModeErrorBoundary";
import { MESSAGES_EN } from "@/lib/messages.en";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const originalIndexedDB = Object.getOwnPropertyDescriptor(window, "indexedDB");
const cleanups: Array<() => void> = [];

afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  vi.useRealTimers();
  vi.restoreAllMocks();
  if (originalIndexedDB) {
    Object.defineProperty(window, "indexedDB", originalIndexedDB);
  } else {
    delete (window as { indexedDB?: unknown }).indexedDB;
  }
});

async function flushMicrotasks() {
  for (let i = 0; i < 8; i += 1) await Promise.resolve();
}

function mountScreen(projectId = "proj-1") {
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
      projectId,
      projectName: "Bracket",
      onGoToDashboard: () => {},
    }));
  });
  return host;
}

describe("Audit gp24-04: SafeModeScreen backup download under refused, hung, or missing IndexedDB", () => {
  it("recovers cleanly to missing state when window.indexedDB getter throws SecurityError", async () => {
    Object.defineProperty(window, "indexedDB", {
      configurable: true,
      get() {
        throw new DOMException("Storage access denied", "SecurityError");
      },
    });
    const host = mountScreen();
    const button = host.querySelector<HTMLButtonElement>("button.primary")!;
    expect(button.disabled).toBe(false);

    await act(async () => {
      button.click();
      await flushMicrotasks();
    });

    expect(button.disabled).toBe(false);
    expect(host.textContent).toContain(MESSAGES_EN["crash.backupMissing"]);
  });

  it("times out a hung indexedDB.open after 5 s, unlocks the button, and closes a late handle", async () => {
    vi.useFakeTimers();
    const close = vi.fn();
    const transaction = vi.fn(() => {
      throw new Error("must not open transaction on late handle");
    });
    let pendingReq: { onsuccess: null | (() => void) } | null = null;
    Object.defineProperty(window, "indexedDB", {
      configurable: true,
      value: {
        open: vi.fn(() => {
          const req = {
            result: { close, objectStoreNames: { contains: () => true }, transaction },
            error: null,
            onsuccess: null as null | (() => void),
            onerror: null,
            onblocked: null,
            onupgradeneeded: null,
          };
          pendingReq = req;
          return req;
        }),
      },
    });

    const host = mountScreen();
    const button = host.querySelector<HTMLButtonElement>("button.primary")!;
    await act(async () => {
      button.click();
    });
    expect(button.disabled).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
      await flushMicrotasks();
    });

    expect(button.disabled).toBe(false);
    expect(host.textContent).toContain(MESSAGES_EN["crash.backupUnanswered"]);
    expect(host.textContent).not.toContain(MESSAGES_EN["crash.backupMissing"]);

    // A late open that succeeds after the timeout must be closed immediately.
    pendingReq!.onsuccess?.();
    expect(close).toHaveBeenCalledTimes(1);
    expect(transaction).not.toHaveBeenCalled();
  });

  it("aborts onupgradeneeded when the projectShapes database does not exist yet", async () => {
    const abort = vi.fn();
    Object.defineProperty(window, "indexedDB", {
      configurable: true,
      value: {
        open: vi.fn(() => {
          const req = {
            result: { close: vi.fn(), objectStoreNames: { contains: () => false } },
            error: new DOMException("Aborted", "AbortError"),
            transaction: {
              abort: () => {
                abort();
                queueMicrotask(() => req.onerror?.());
              },
            },
            onsuccess: null as null | (() => void),
            onerror: null as null | (() => void),
            onblocked: null,
            onupgradeneeded: null as null | (() => void),
          };
          queueMicrotask(() => req.onupgradeneeded?.());
          return req;
        }),
      },
    });

    const host = mountScreen();
    const button = host.querySelector<HTMLButtonElement>("button.primary")!;
    await act(async () => {
      button.click();
      await flushMicrotasks();
    });

    expect(abort).toHaveBeenCalledTimes(1);
    expect(button.disabled).toBe(false);
    expect(host.textContent).toContain(MESSAGES_EN["crash.backupMissing"]);
  });

  it("still downloads the stored .lyl package and closes the database on healthy storage", async () => {
    const close = vi.fn();
    const payload = new Uint8Array([80, 75, 3, 4, 1, 2, 3]);
    const createObjectURL = vi.fn(() => "blob:test-lyl");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", Object.assign({}, URL, { createObjectURL, revokeObjectURL }));
    const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    Object.defineProperty(window, "indexedDB", {
      configurable: true,
      value: {
        open: vi.fn(() => {
          const fakeDb = {
            close,
            objectStoreNames: { contains: () => true },
            transaction: () => ({
              objectStore: () => ({
                get: () => {
                  const getReq = {
                    result: { id: "proj-1", lylPackage: payload },
                    error: null,
                    onsuccess: null as null | (() => void),
                    onerror: null,
                  };
                  queueMicrotask(() => getReq.onsuccess?.());
                  return getReq;
                },
              }),
              onerror: null,
              onabort: null,
            }),
          };
          const req = {
            result: fakeDb,
            error: null,
            onsuccess: null as null | (() => void),
            onerror: null,
            onblocked: null,
            onupgradeneeded: null,
          };
          queueMicrotask(() => req.onsuccess?.());
          return req;
        }),
      },
    });

    const host = mountScreen();
    const button = host.querySelector<HTMLButtonElement>("button.primary")!;
    await act(async () => {
      button.click();
      await flushMicrotasks();
    });

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(anchorClick).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
    expect(button.disabled).toBe(false);
    expect(host.textContent).not.toContain(MESSAGES_EN["crash.backupMissing"]);
  });
});
