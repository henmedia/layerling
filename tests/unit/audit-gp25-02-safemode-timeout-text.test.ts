// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SafeModeScreen } from "@/components/SafeModeErrorBoundary";
import { LANGUAGES } from "@/lib/languages";
import { MESSAGES_EN } from "@/lib/messages.en";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MESSAGE_FILES = import.meta.glob("../../apps/web/src/lib/messages.*.ts", { eager: true }) as Record<
  string,
  Record<string, Record<string, string>>
>;

function catalogueOf(language: string) {
  const entry = Object.entries(MESSAGE_FILES).find(([file]) => file.endsWith(`/messages.${language}.ts`));
  return entry ? entry[1][`MESSAGES_${language.toUpperCase().replace(/-/g, "_")}`] : undefined;
}

const BIDI_MARKS = /[\u200E\u200F\u202A-\u202E\u2066-\u2069\u061C]/;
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

describe("Audit gp25-02 (c): SafeModeScreen shows unanswered-storage notice on open timeout or blocked open", () => {
  const unansweredKey = "crash.backupUnanswered";

  it("shows crash.backupUnanswered instead of crash.backupMissing when indexedDB.open times out", async () => {
    vi.useFakeTimers();
    const close = vi.fn();
    let pendingReq: { onsuccess: null | (() => void) } | null = null;
    Object.defineProperty(window, "indexedDB", {
      configurable: true,
      value: {
        open: vi.fn(() => {
          const req = {
            result: { close, objectStoreNames: { contains: () => true } },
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

    const expected = (MESSAGES_EN as Record<string, string>)[unansweredKey];
    expect(expected).toBeTruthy();
    expect(button.disabled).toBe(false);
    expect(host.textContent).toContain(expected);
    expect(host.textContent).not.toContain(MESSAGES_EN["crash.backupMissing"]);

    pendingReq!.onsuccess?.();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("shows crash.backupUnanswered instead of crash.backupMissing when indexedDB.open is blocked, and lets a retry succeed", async () => {
    const close = vi.fn();
    const payload = new Uint8Array([80, 75, 3, 4, 9, 8, 7]);
    const createObjectURL = vi.fn(() => "blob:retry-lyl");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", Object.assign({}, URL, { createObjectURL, revokeObjectURL }));
    const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    let attempt = 0;
    Object.defineProperty(window, "indexedDB", {
      configurable: true,
      value: {
        open: vi.fn(() => {
          attempt += 1;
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
            onblocked: null as null | (() => void),
            onupgradeneeded: null,
          };
          if (attempt === 1) {
            queueMicrotask(() => req.onblocked?.());
          } else {
            queueMicrotask(() => req.onsuccess?.());
          }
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

    const expected = (MESSAGES_EN as Record<string, string>)[unansweredKey];
    expect(expected).toBeTruthy();
    expect(button.disabled).toBe(false);
    expect(host.textContent).toContain(expected);
    expect(host.textContent).not.toContain(MESSAGES_EN["crash.backupMissing"]);

    // Second click succeeds and clears the unanswered notice.
    await act(async () => {
      button.click();
      await flushMicrotasks();
    });
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(anchorClick).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
    expect(host.textContent).not.toContain(expected);
    expect(host.textContent).not.toContain(MESSAGES_EN["crash.backupMissing"]);
  });

  it("still shows crash.backupMissing when the design genuinely has no stored record", async () => {
    const close = vi.fn();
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
                    result: undefined,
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

    expect(close).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain(MESSAGES_EN["crash.backupMissing"]);
    const unansweredText = (MESSAGES_EN as Record<string, string>)[unansweredKey];
    if (unansweredText) expect(host.textContent).not.toContain(unansweredText);
  });

  it("shows crash.backupUnanswered when the read fails after the database opened (GP25-02 review)", async () => {
    const close = vi.fn();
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
                    result: undefined,
                    error: new Error("read failed"),
                    onsuccess: null,
                    onerror: null as null | (() => void),
                  };
                  queueMicrotask(() => getReq.onerror?.());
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

    expect(close).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain((MESSAGES_EN as Record<string, string>)[unansweredKey]);
    expect(host.textContent).not.toContain(MESSAGES_EN["crash.backupMissing"]);
  });

  it("defines crash.backupUnanswered in all 27 languages without placeholders, stray bidi marks, or untranslated English", () => {
    const enText = (MESSAGES_EN as Record<string, string>)[unansweredKey];
    expect(enText).toBeTruthy();
    expect(LANGUAGES).toHaveLength(27);

    for (const lang of LANGUAGES) {
      const cat = catalogueOf(lang);
      expect(cat, lang).toBeDefined();
      const text = cat![unansweredKey];
      expect(typeof text, `${lang}:${unansweredKey}`).toBe("string");
      expect(text.trim().length, `${lang}:${unansweredKey}`).toBeGreaterThan(0);
      expect(text.match(/\{\w+\}/g), `${lang}:${unansweredKey} placeholders`).toBeNull();
      expect(BIDI_MARKS.test(text), `${lang}:${unansweredKey} bidi`).toBe(false);
      if (lang !== "en") {
        expect(text, `${lang}:${unansweredKey} untranslated`).not.toBe(enText);
      }
    }
  });
});
