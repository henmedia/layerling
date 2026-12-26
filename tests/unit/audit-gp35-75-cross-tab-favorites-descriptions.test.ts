// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { DESIGN_FAVORITES_STORAGE_KEY, readDesignFavorites } from "@/lib/designFavorites";
import { writeDesignDescription } from "@/lib/designDescription";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const origMatchMedia = window.matchMedia;
const origFetch = globalThis.fetch;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

function seedTwoDesigns() {
  const now = Date.now();
  window.localStorage.setItem("layerling.language", "en");
  window.localStorage.setItem("layerling.welcomeHidden", "1");
  window.localStorage.setItem("layerling.lostDesignsLookedFor", String(now));
  window.localStorage.setItem("layerling.designFolders", "[]");
  window.localStorage.setItem(DESIGN_FAVORITES_STORAGE_KEY, JSON.stringify({ browser: [], server: [] }));
  window.localStorage.setItem("layerling.projects", JSON.stringify([
    { id: "p-a", name: "Alpha", createdAt: now - 2000, updatedAt: now - 2000, shapes: 1, accent: "cyan", revision: 1 },
    { id: "p-b", name: "Beta", createdAt: now - 1000, updatedAt: now - 1000, shapes: 2, accent: "green", revision: 1 },
  ]));
}

beforeEach(() => {
  window.localStorage.clear();
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
});

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  window.localStorage.clear();
  window.matchMedia = origMatchMedia;
  globalThis.fetch = origFetch;
  vi.restoreAllMocks();
});

async function mountHome() {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(createElement(Home));
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  return host;
}

describe("Audit gp35-75: cross-tab sync of design favourites and descriptions", () => {
  it("picks up favourites written by another tab and does not overwrite them when starring another design", async () => {
    seedTwoDesigns();
    const dom = await mountHome();

    // Another tab stars Alpha in localStorage (storage event fires).
    const otherTabPayload = JSON.stringify({ browser: ["p-a"], server: [] });
    window.localStorage.setItem(DESIGN_FAVORITES_STORAGE_KEY, otherTabPayload);
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: DESIGN_FAVORITES_STORAGE_KEY, newValue: otherTabPayload }));
    });
    expect([...dom.querySelectorAll(".dashboard-favorites .project-card-title")].map((e) => e.textContent)).toEqual(["Alpha"]);

    // Even if another tab writes a new favourite before the storage event arrives, starring Beta preserves it.
    const racierPayload = JSON.stringify({ browser: ["p-a", "p-extra"], server: [] });
    window.localStorage.setItem(DESIGN_FAVORITES_STORAGE_KEY, racierPayload);

    const betaCard = [...dom.querySelectorAll(".project-grid .project-card")].find(
      (c) => c.querySelector(".project-card-title")?.textContent === "Beta",
    )!;
    act(() => {
      betaCard.querySelector<HTMLButtonElement>(".project-menu-trigger")!.click();
    });
    act(() => {
      dom.querySelector<HTMLButtonElement>(".project-card-menu button")!.click();
    });

    const stored = readDesignFavorites();
    expect(stored.browser).toContain("p-a");
    expect(stored.browser).toContain("p-extra");
    expect(stored.browser).toContain("p-b");
  }, 30_000);

  it("refreshes card description badges and aria-description when another tab edits a design description", async () => {
    seedTwoDesigns();
    const dom = await mountHome();
    expect(dom.querySelectorAll(".project-card-description-mark").length).toBe(0);

    // Another tab writes a description for Alpha.
    writeDesignDescription("p-a", "cross-tab-note");
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", {
        key: "layerling.designDescription.p-a",
        newValue: "cross-tab-note",
      }));
    });

    expect(dom.querySelectorAll(".project-card-description-mark").length).toBe(1);
    const alphaBtn = [...dom.querySelectorAll<HTMLButtonElement>(".project-card-open")].find(
      (b) => b.querySelector(".project-card-title")?.textContent === "Alpha",
    );
    expect(alphaBtn?.getAttribute("aria-description")).toBe("cross-tab-note");
  }, 30_000);

  it("keeps favourites in memory when localStorage is emptied and writes all of them back on the next star", async () => {
    const now = Date.now();
    window.localStorage.setItem("layerling.language", "en");
    window.localStorage.setItem("layerling.welcomeHidden", "1");
    window.localStorage.setItem("layerling.lostDesignsLookedFor", String(now));
    window.localStorage.setItem("layerling.designFolders", "[]");
    window.localStorage.setItem(DESIGN_FAVORITES_STORAGE_KEY, JSON.stringify({ browser: ["p-a", "p-b"], server: [] }));
    window.localStorage.setItem("layerling.projects", JSON.stringify([
      { id: "p-a", name: "Alpha", createdAt: now - 3000, updatedAt: now - 3000, shapes: 1, accent: "cyan", revision: 1 },
      { id: "p-b", name: "Beta", createdAt: now - 2000, updatedAt: now - 2000, shapes: 2, accent: "green", revision: 1 },
      { id: "p-c", name: "Gamma", createdAt: now - 1000, updatedAt: now - 1000, shapes: 3, accent: "gold", revision: 1 },
    ]));

    const dom = await mountHome();
    const favTitles = () => [...dom.querySelectorAll(".dashboard-favorites .project-card-title")].map((e) => e.textContent);
    expect(favTitles()).toEqual(["Beta", "Alpha"]);

    // Another tab clears localStorage completely (key === null).
    window.localStorage.clear();
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: null }));
    });
    expect(favTitles()).toEqual(["Beta", "Alpha"]);

    // Starring Gamma must keep Alpha and Beta alongside Gamma rather than writing only ["p-c"].
    const starCard = (name: string) => {
      const card = [...dom.querySelectorAll(".project-grid .project-card")].find(
        (c) => c.querySelector(".project-card-title")?.textContent === name,
      )!;
      act(() => {
        card.querySelector<HTMLButtonElement>(".project-menu-trigger")!.click();
      });
      act(() => {
        dom.querySelector<HTMLButtonElement>(".project-card-menu button")!.click();
      });
    };
    starCard("Gamma");
    expect(readDesignFavorites().browser).toEqual(["p-a", "p-b", "p-c"]);

    // Even without a storage event, a missing key on the next toggle keeps in-memory favourites.
    window.localStorage.removeItem(DESIGN_FAVORITES_STORAGE_KEY);
    starCard("Gamma");
    expect(readDesignFavorites().browser).toEqual(["p-a", "p-b"]);

    // Explicitly clearing the last star in another tab (valid empty JSON, not null) still syncs to empty.
    const emptyPayload = JSON.stringify({ browser: [], server: [] });
    window.localStorage.setItem(DESIGN_FAVORITES_STORAGE_KEY, emptyPayload);
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: DESIGN_FAVORITES_STORAGE_KEY, newValue: emptyPayload }));
    });
    expect(favTitles()).toEqual([]);
  }, 30_000);

  it("preserves an unsaved star from full storage across another tab's favourite changes", async () => {
    const now = Date.now();
    window.localStorage.setItem("layerling.language", "en");
    window.localStorage.setItem("layerling.welcomeHidden", "1");
    window.localStorage.setItem("layerling.lostDesignsLookedFor", String(now));
    window.localStorage.setItem("layerling.designFolders", "[]");
    window.localStorage.setItem(DESIGN_FAVORITES_STORAGE_KEY, JSON.stringify({ browser: ["p-a"], server: [] }));
    window.localStorage.setItem("layerling.projects", JSON.stringify([
      { id: "p-a", name: "Alpha", createdAt: now - 4000, updatedAt: now - 4000, shapes: 1, accent: "cyan", revision: 1 },
      { id: "p-b", name: "Beta", createdAt: now - 3000, updatedAt: now - 3000, shapes: 2, accent: "green", revision: 1 },
      { id: "p-c", name: "Gamma", createdAt: now - 2000, updatedAt: now - 2000, shapes: 3, accent: "gold", revision: 1 },
      { id: "p-d", name: "Delta", createdAt: now - 1000, updatedAt: now - 1000, shapes: 4, accent: "red", revision: 1 },
    ]));

    const dom = await mountHome();
    const favTitles = () => [...dom.querySelectorAll(".dashboard-favorites .project-card-title")].map((e) => e.textContent);
    const toggleCardStar = (name: string) => {
      const card = [...dom.querySelectorAll(".project-grid .project-card")].find(
        (c) => c.querySelector(".project-card-title")?.textContent === name,
      )!;
      act(() => {
        card.querySelector<HTMLButtonElement>(".project-menu-trigger")!.click();
      });
      act(() => {
        dom.querySelector<HTMLButtonElement>(".project-card-menu button")!.click();
      });
    };

    expect(favTitles()).toEqual(["Alpha"]);

    // Storage becomes full so starring Beta only lives in memory.
    const origSetItem = Storage.prototype.setItem;
    let storageFull = true;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (storageFull && key === DESIGN_FAVORITES_STORAGE_KEY) {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      }
      return origSetItem.call(this, key, value);
    });

    toggleCardStar("Beta");
    expect(favTitles()).toEqual(["Beta", "Alpha"]);
    expect(readDesignFavorites().browser).toEqual(["p-a"]);

    // Another tab writes Gamma into storage and fires a storage event: Beta must not vanish.
    const otherTab1 = JSON.stringify({ browser: ["p-a", "p-c"], server: [] });
    origSetItem.call(window.localStorage, DESIGN_FAVORITES_STORAGE_KEY, otherTab1);
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: DESIGN_FAVORITES_STORAGE_KEY, newValue: otherTab1 }));
    });
    expect(favTitles()).toEqual(["Gamma", "Beta", "Alpha"]);

    // Another tab unstars Alpha: Alpha goes, Gamma stays, and unsaved Beta still survives.
    const otherTab2 = JSON.stringify({ browser: ["p-c"], server: [] });
    origSetItem.call(window.localStorage, DESIGN_FAVORITES_STORAGE_KEY, otherTab2);
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: DESIGN_FAVORITES_STORAGE_KEY, newValue: otherTab2 }));
    });
    expect(favTitles()).toEqual(["Gamma", "Beta"]);

    // Space frees up; another tab adds Delta (before event arrives), then this tab stars Alpha -> all four persist.
    storageFull = false;
    origSetItem.call(window.localStorage, DESIGN_FAVORITES_STORAGE_KEY, JSON.stringify({ browser: ["p-c", "p-d"], server: [] }));
    toggleCardStar("Alpha");
    expect(new Set(readDesignFavorites().browser)).toEqual(new Set(["p-a", "p-b", "p-c", "p-d"]));
  }, 30_000);

  it("re-reads only the named design description on cross-tab storage events instead of all 800", async () => {
    const now = Date.now();
    window.localStorage.setItem("layerling.language", "en");
    window.localStorage.setItem("layerling.welcomeHidden", "1");
    window.localStorage.setItem("layerling.lostDesignsLookedFor", String(now));
    window.localStorage.setItem("layerling.designFolders", "[]");
    window.localStorage.setItem(DESIGN_FAVORITES_STORAGE_KEY, JSON.stringify({ browser: [], server: [] }));
    const projects = Array.from({ length: 800 }, (_, i) => ({
      id: `d-${i}`,
      name: `Design ${String(i).padStart(4, "0")}`,
      createdAt: now - (800 - i) * 60_000,
      updatedAt: now - i * 1_000,
      shapes: 1,
      accent: (["cyan", "green", "gold", "red"] as const)[i % 4],
      revision: 1,
    }));
    window.localStorage.setItem("layerling.projects", JSON.stringify(projects));

    const dom = await mountHome();

    const descReads: string[] = [];
    const origGetItem = Storage.prototype.getItem;
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(function (this: Storage, key: string) {
      if (key.startsWith("layerling.designDescription.")) descReads.push(key);
      return origGetItem.call(this, key);
    });

    // One description event from another tab must read only that one design's key.
    writeDesignDescription("d-0", "updated-note-0");
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", {
        key: "layerling.designDescription.d-0",
        newValue: "updated-note-0",
      }));
    });
    expect(descReads).toEqual(["layerling.designDescription.d-0"]);
    const firstBtn = [...dom.querySelectorAll<HTMLButtonElement>(".project-card-open")].find(
      (b) => b.querySelector(".project-card-title")?.textContent === "Design 0000",
    );
    expect(firstBtn?.getAttribute("aria-description")).toBe("updated-note-0");

    // 20 description events must read only the 20 named keys, not 20 * 800 = 16,000, and batch cleanly.
    descReads.length = 0;
    act(() => {
      for (let i = 1; i <= 20; i += 1) {
        writeDesignDescription(`d-${i}`, `note-${i}`);
        window.dispatchEvent(new StorageEvent("storage", {
          key: `layerling.designDescription.d-${i}`,
          newValue: `note-${i}`,
        }));
      }
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 120));
    });
    expect(descReads).toHaveLength(20);
    expect(dom.querySelectorAll(".project-card-description-mark").length).toBe(21);

    // An event for an unknown/deleted design id reads 0 keys.
    descReads.length = 0;
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", {
        key: "layerling.designDescription.not-in-list",
        newValue: "ignored",
      }));
    });
    expect(descReads).toEqual([]);
  }, 30_000);
});
