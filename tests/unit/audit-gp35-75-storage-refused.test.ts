// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { checkAppUpdate, dismissUpdate, isUpdateDismissed } from "@/lib/appUpdate";
import { emptyDesignFavorites, readDesignFavorites, writeDesignFavorites } from "@/lib/designFavorites";
import { writeProjectList } from "@/lib/designListStorage";
import { designStorageValues, writeDesignStorageValues } from "@/lib/designStorageCleanup";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const origLocalStorage = Object.getOwnPropertyDescriptor(window, "localStorage");
const origSessionStorage = Object.getOwnPropertyDescriptor(window, "sessionStorage");
const origIndexedDB = Object.getOwnPropertyDescriptor(window, "indexedDB");
const origMatchMedia = window.matchMedia;
const origFetch = globalThis.fetch;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

function blockBrowserStorage() {
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    get() {
      throw new DOMException("The operation is insecure.", "SecurityError");
    },
  });
  Object.defineProperty(window, "sessionStorage", {
    configurable: true,
    get() {
      throw new DOMException("The operation is insecure.", "SecurityError");
    },
  });
  Object.defineProperty(window, "indexedDB", {
    configurable: true,
    get() {
      throw new DOMException("The operation is insecure.", "SecurityError");
    },
  });
}

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  if (origLocalStorage) Object.defineProperty(window, "localStorage", origLocalStorage);
  if (origSessionStorage) Object.defineProperty(window, "sessionStorage", origSessionStorage);
  if (origIndexedDB) Object.defineProperty(window, "indexedDB", origIndexedDB);
  else delete (window as { indexedDB?: unknown }).indexedDB;
  window.matchMedia = origMatchMedia;
  globalThis.fetch = origFetch;
  vi.restoreAllMocks();
});

describe("Audit gp35-75: start page and storage helpers survive refused localStorage and indexedDB", () => {
  it("designFavorites, designListStorage, designStorageCleanup, and appUpdate do not throw when storage getters throw SecurityError", async () => {
    blockBrowserStorage();
    expect(readDesignFavorites()).toEqual(emptyDesignFavorites());
    expect(() => writeDesignFavorites(emptyDesignFavorites())).not.toThrow();
    expect(writeProjectList(null, "layerling.projects", "[]")).toBe(false);
    expect(designStorageValues("proj-1")).toEqual(new Map());
    expect(() => writeDesignStorageValues(new Map([["layerling.designDescription.proj-1", "hi"]]), {})).not.toThrow();
    expect(isUpdateDismissed("v1.0.0")).toBe(false);
    expect(() => dismissUpdate("v1.0.0")).not.toThrow();
    await expect(checkAppUpdate("1.0.0", undefined, { fetchFn: vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch })).resolves.toBeNull();
  });

  it("mounts Home without throwing when both localStorage and indexedDB getters throw SecurityError", async () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
    blockBrowserStorage();

    const errors: unknown[] = [];
    const onError = (e: ErrorEvent) => errors.push(e.error ?? e.message);
    window.addEventListener("error", onError);

    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    try {
      await act(async () => {
        root!.render(createElement(Home));
        await new Promise((resolve) => setTimeout(resolve, 60));
      });
      expect(host.querySelector(".dashboard-shell")).not.toBeNull();
      expect(errors).toEqual([]);
    } finally {
      window.removeEventListener("error", onError);
    }
  });
});
