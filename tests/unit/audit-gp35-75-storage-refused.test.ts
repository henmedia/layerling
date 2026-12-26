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

  it("omits unreadable keys from designStorageValues so undo never deletes them for any caller", () => {
    const held = new Map<string, string>([
      ["layerling.designDescription.p1", "mine"],
      ["layerling.designView.p1", "v1"],
    ]);
    let failKey: string | null = "layerling.designDescription.p1";
    const storage = {
      getItem: (key: string) => {
        if (key === failKey) throw new DOMException("Temporary read failure", "SecurityError");
        return held.get(key) ?? null;
      },
      setItem: (key: string, value: string) => {
        held.set(key, value);
      },
      removeItem: (key: string) => {
        held.delete(key);
      },
    };

    const before = designStorageValues("p1", storage);
    expect(before.has("layerling.designDescription.p1")).toBe(false);
    expect(before.get("layerling.designView.p1")).toBe("v1");
    expect(before.has("layerling.tapeMeasurements.p1")).toBe(true);
    expect(before.get("layerling.tapeMeasurements.p1")).toBeNull();

    // Reads succeed again; another step writes a new view and a new tape, then undoes.
    failKey = null;
    held.set("layerling.designView.p1", "v2");
    held.set("layerling.tapeMeasurements.p1", "tape-1");
    const written = designStorageValues("p1", storage);

    writeDesignStorageValues(before, { written }, storage);
    expect(held.get("layerling.designDescription.p1")).toBe("mine");
    expect(held.get("layerling.designView.p1")).toBe("v1");
    expect(held.has("layerling.tapeMeasurements.p1")).toBe(false);

    // Also holds for any caller restoring `before` directly without `written` (e.g. backup restore undo).
    writeDesignStorageValues(before, {}, storage);
    expect(held.get("layerling.designDescription.p1")).toBe("mine");

    // If `written` cannot read a key, undo leaves that key untouched too.
    const beforeClean = designStorageValues("p1", storage);
    held.set("layerling.designDescription.p1", "updated");
    failKey = "layerling.designDescription.p1";
    const writtenPartial = designStorageValues("p1", storage);
    expect(writtenPartial.has("layerling.designDescription.p1")).toBe(false);
    failKey = null;
    writeDesignStorageValues(beforeClean, { written: writtenPartial }, storage);
    expect(held.get("layerling.designDescription.p1")).toBe("updated");
  });
});
