// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETED_DESIGN_PREFIX, isDesignMarkedDeleted, readDeletedDesignMarks } from "@/lib/designListStorage";

// The work itself takes a few seconds, and longer beside other tests.
vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const KEY = "layerling.projects";
const design = (id: string, more = {}) => ({
  id,
  name: id,
  createdAt: 1700000000000,
  updatedAt: 1,
  revision: 1,
  shapes: 1,
  accent: "gold",
  ...more,
});

describe("Audit gp35-89: readDeletedDesignMarks equivalence", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("matches isDesignMarkedDeleted across normal, special, empty and failing storage", () => {
    localStorage.clear();
    const cases = ["alpha", "with.dot", "ümlaut/slash", "", "missing", "layerling.deletedDesign.nested"];
    localStorage.setItem(`${DELETED_DESIGN_PREFIX}alpha`, String(Date.now()));
    localStorage.setItem(`${DELETED_DESIGN_PREFIX}with.dot`, "1");
    localStorage.setItem(`${DELETED_DESIGN_PREFIX}ümlaut/slash`, "");
    localStorage.setItem(`${DELETED_DESIGN_PREFIX}`, "1");
    localStorage.setItem("layerling.other", "1");

    const marks = readDeletedDesignMarks(localStorage);
    for (const id of cases) {
      expect(marks.has(id), id).toBe(isDesignMarkedDeleted(id, localStorage));
    }
    expect(marks.has("other")).toBe(false);

    const broken = {
      get length(): number { throw new Error("SecurityError"); },
      key(): string | null { throw new Error("SecurityError"); },
      getItem(): string | null { throw new Error("SecurityError"); },
    };
    expect(readDeletedDesignMarks(broken).size).toBe(0);
    expect(isDesignMarkedDeleted("alpha", broken)).toBe(false);
  });
});

describe("Audit gp35-89: storage event reads deleted design marks once instead of per design across every pass", () => {
  let root: Root | null = null;
  let host: HTMLElement;

  beforeEach(async () => {
    localStorage.clear();
    window.matchMedia = vi.fn().mockImplementation((media: string) => ({
      matches: false,
      media,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const list = Array.from({ length: 800 }, (_, i) => design(`d${i}`));
    localStorage.setItem(KEY, JSON.stringify(list));
    localStorage.setItem(`${DELETED_DESIGN_PREFIX}d10`, String(Date.now()));
    localStorage.setItem(`${DELETED_DESIGN_PREFIX}d500`, String(Date.now()));

    const { default: Home } = await import("@/app/page");
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(Home));
      await new Promise((done) => setTimeout(done, 80));
    });
  });

  afterEach(() => {
    act(() => root?.unmount());
    host.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("reads deleted marks in bulk on a storage event and keeps the exact same filtered result", async () => {
    const incoming = Array.from({ length: 800 }, (_, i) =>
      design(`d${i}`, i === 0 ? { name: "Renamed 0", cardAt: 100 } : {}),
    );
    const payload = JSON.stringify(incoming);
    localStorage.setItem(KEY, payload);

    let deletedGetItemCalls = 0;
    let keyCalls = 0;
    const origGetItem = Storage.prototype.getItem;
    const origKey = Storage.prototype.key;
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(function (this: Storage, key: string) {
      if (key.startsWith(DELETED_DESIGN_PREFIX)) deletedGetItemCalls += 1;
      return origGetItem.call(this, key);
    });
    vi.spyOn(Storage.prototype, "key").mockImplementation(function (this: Storage, index: number) {
      keyCalls += 1;
      return origKey.call(this, index);
    });

    await act(async () => {
      window.dispatchEvent(new StorageEvent("storage", { key: KEY, newValue: payload }));
      await new Promise((done) => setTimeout(done, 40));
    });
    const eventDeletedGetItemCalls = deletedGetItemCalls;
    const eventKeyCalls = keyCalls;

    const stored = JSON.parse(origGetItem.call(localStorage, KEY) ?? "[]") as Array<{ id: string; name: string }>;
    expect(stored.length).toBe(798);
    expect(stored.some((d) => d.id === "d10" || d.id === "d500")).toBe(false);
    expect(stored.find((d) => d.id === "d0")?.name).toBe("Renamed 0");
    expect(isDesignMarkedDeleted("d10", localStorage)).toBe(true);
    expect(isDesignMarkedDeleted("d0", localStorage)).toBe(false);

    // Must read the deleted marks in bulk rather than polling getItem per design (7,188 calls before).
    expect(eventDeletedGetItemCalls).toBe(0);
    expect(eventKeyCalls).toBeGreaterThan(0);
    expect(eventKeyCalls).toBeLessThan(100);
  }, 25_000);
});
