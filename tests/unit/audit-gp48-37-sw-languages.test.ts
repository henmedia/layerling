// @vitest-environment jsdom
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LANGUAGE_LIST_CHANGED_EVENT, writeLanguageList } from "@/lib/languageList";
import { LANGUAGES_KEY, LANGUAGES_SIGNAL } from "@/lib/offlineLanguages";

describe("audit gp48-37: service worker language list and controllerchange sync", () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;

  afterEach(() => {
    if (root) {
      act(() => root!.unmount());
      root = null;
    }
    host?.remove();
    host = null;
    window.localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("dispatches LANGUAGE_LIST_CHANGED_EVENT when writeLanguageList updates the short list", () => {
    const events: Event[] = [];
    const listener = (event: Event) => events.push(event);
    window.addEventListener(LANGUAGE_LIST_CHANGED_EVENT, listener);
    try {
      writeLanguageList(["de", "fr"]);
      expect(events).toHaveLength(1);
      writeLanguageList(null);
      expect(events).toHaveLength(2);
    } finally {
      window.removeEventListener(LANGUAGE_LIST_CHANGED_EVENT, listener);
    }
  });

  it("syncs languages to the service worker when the short language list changes or controllerchange fires", async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const posted: unknown[] = [];
    const swListeners = new Map<string, Set<() => void>>();
    const active = { postMessage: (msg: unknown) => posted.push(msg) };
    const registration = { active };
    const swContainer = {
      getRegistration: async () => registration,
      register: async () => registration,
      ready: Promise.resolve(registration),
      addEventListener: (type: string, fn: () => void) => {
        if (!swListeners.has(type)) swListeners.set(type, new Set());
        swListeners.get(type)!.add(fn);
      },
      removeEventListener: (type: string, fn: () => void) => {
        swListeners.get(type)?.delete(fn);
      },
    };
    const metaStore = new Map<string, string>();
    const fakeCaches = {
      open: async () => ({
        match: async (key: string) => (metaStore.has(key) ? new Response(metaStore.get(key)) : undefined),
        put: async (key: string, res: Response) => void metaStore.set(key, await res.text()),
      }),
    };
    vi.stubGlobal("caches", fakeCaches);
    Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });
    Object.defineProperty(navigator, "serviceWorker", { value: swContainer, configurable: true });
    vi.resetModules();
    vi.doMock("@/lib/offlineSupport", () => ({ offlineAvailable: () => true }));
    const { ServiceWorkerRegistration } = await import("@/components/ServiceWorkerRegistration");

    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(ServiceWorkerRegistration));
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const afterMount = posted.length;
    expect(afterMount).toBeGreaterThanOrEqual(1);

    // Changing the short language list notifies the SW without switching active language.
    await act(async () => {
      writeLanguageList(["de", "fr"]);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(posted.length).toBeGreaterThan(afterMount);
    expect(JSON.parse(metaStore.get(LANGUAGES_KEY) ?? "[]")).toEqual(expect.arrayContaining(["de", "fr"]));

    // A newly activated SW taking control (e.g. update from 1.219.0) also receives LANGUAGES_SIGNAL.
    const beforeCtrl = posted.length;
    await act(async () => {
      for (const fn of swListeners.get("controllerchange") ?? []) fn();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(posted.length).toBeGreaterThan(beforeCtrl);
    expect(posted[posted.length - 1]).toEqual({ type: LANGUAGES_SIGNAL });
  });
});
