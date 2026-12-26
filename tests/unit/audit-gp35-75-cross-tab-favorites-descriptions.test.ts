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
  });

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
  });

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
  });
});
