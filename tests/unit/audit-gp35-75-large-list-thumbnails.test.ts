// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type ObserverRecord = {
  callback: IntersectionObserverCallback;
  observed: Set<Element>;
  options?: IntersectionObserverInit;
};

const origMatchMedia = window.matchMedia;
const origFetch = globalThis.fetch;
const origIntersectionObserver = globalThis.IntersectionObserver;

let root: Root | null = null;
let host: HTMLDivElement | null = null;
let observers: ObserverRecord[] = [];

function installMockIntersectionObserver() {
  observers = [];
  class MockIntersectionObserver implements IntersectionObserver {
    readonly root = null;
    readonly rootMargin: string;
    readonly thresholds: readonly number[] = [0];
    private readonly record: ObserverRecord;
    constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
      this.rootMargin = options?.rootMargin ?? "0px";
      this.record = { callback, observed: new Set(), options };
      observers.push(this.record);
    }
    observe(target: Element) {
      this.record.observed.add(target);
    }
    unobserve(target: Element) {
      this.record.observed.delete(target);
    }
    disconnect() {
      this.record.observed.clear();
    }
    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  }
  globalThis.IntersectionObserver = MockIntersectionObserver as unknown as typeof IntersectionObserver;
}

function triggerIntersect(target: Element) {
  for (const rec of observers) {
    if (!rec.observed.has(target)) continue;
    rec.callback(
      [{ target, isIntersecting: true, intersectionRatio: 1 } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    );
  }
}

function isElementObserved(target: Element | null): boolean {
  if (!target) return false;
  return observers.some((rec) => rec.observed.has(target));
}

function makeServerProjects(count: number, path = "") {
  const now = Date.now();
  return Array.from({ length: count }, (_, i) => ({
    fileName: `Server-${String(i).padStart(4, "0")}.lyl`,
    name: `Server ${String(i).padStart(4, "0")}`,
    updatedAt: now - i * 1_000,
    size: 2048,
    revision: `rev-${i}`,
    path,
  }));
}

function seedDesigns(count: number, options?: { folderDesigns?: number }) {
  const now = Date.now();
  const folderDesigns = options?.folderDesigns ?? 0;
  window.localStorage.setItem("layerling.language", "en");
  window.localStorage.setItem("layerling.welcomeHidden", "1");
  window.localStorage.setItem("layerling.lostDesignsLookedFor", String(now));
  window.localStorage.setItem(
    "layerling.designFolders",
    JSON.stringify(folderDesigns > 0 ? [{ id: "folder-1", name: "Big Folder", parentId: null, createdAt: now - 5000 }] : []),
  );
  window.localStorage.setItem("layerling.designFavorites", JSON.stringify({ browser: [], server: [] }));
  const projects = Array.from({ length: count + folderDesigns }, (_, i) => ({
    id: `big-${i}`,
    name: `Design ${String(i).padStart(4, "0")}`,
    createdAt: now - (count + folderDesigns - i) * 60_000,
    updatedAt: now - i * 1_000,
    shapes: 1,
    accent: (["cyan", "green", "gold", "red"] as const)[i % 4],
    revision: 1,
    thumbnailUrl: `/api/thumb?id=big-${i}`,
    ...(i >= count ? { folderId: "folder-1" } : {}),
  }));
  window.localStorage.setItem("layerling.projects", JSON.stringify(projects));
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
  if (origIntersectionObserver) globalThis.IntersectionObserver = origIntersectionObserver;
  else delete (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver;
  vi.restoreAllMocks();
});

async function mountHome() {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(createElement(Home));
    await new Promise((resolve) => setTimeout(resolve, 60));
  });
  return host;
}

describe("Audit gp35-75: large design lists render incrementally and decode thumbnails lazily", () => {
  it("renders only the initial batch for 800 designs, grows on sentinel intersection, and mounts thumbnails only when near the viewport", async () => {
    installMockIntersectionObserver();
    seedDesigns(800);
    const dom = await mountHome();

    // Heading shows all 800 designs, while DOM starts with a fast initial slice (< 100 cards).
    expect(dom.querySelector("h1")?.textContent).toContain("800");
    const initialCards = dom.querySelectorAll(".project-grid .project-card");
    expect(initialCards.length).toBeGreaterThan(0);
    expect(initialCards.length).toBeLessThan(100);

    // None of the card thumbnails should mount <img> before entering the viewport observer.
    expect(dom.querySelectorAll(".project-thumbnail-image").length).toBe(0);

    // Intersecting the first card's preview mounts its lazy, async-decoded <img>.
    const firstPreview = initialCards[0].querySelector(".project-preview")!;
    act(() => {
      triggerIntersect(firstPreview);
    });
    const mountedImgs = dom.querySelectorAll<HTMLImageElement>(".project-thumbnail-image");
    expect(mountedImgs.length).toBe(1);
    expect(mountedImgs[0].getAttribute("loading")).toBe("lazy");
    expect(mountedImgs[0].getAttribute("decoding")).toBe("async");

    // Intersecting the bottom sentinel loads the next batch of cards without duplicates.
    const sentinel = dom.querySelector(".project-grid-sentinel")!;
    expect(sentinel).not.toBeNull();
    act(() => {
      triggerIntersect(sentinel);
    });
    const grownCards = dom.querySelectorAll(".project-grid .project-card");
    expect(grownCards.length).toBeGreaterThan(initialCards.length);
    const titles = [...grownCards].map((c) => c.querySelector(".project-card-title")?.textContent);
    expect(new Set(titles).size).toBe(titles.length);

    // Search still finds design #0750 immediately even before scrolling down.
    const searchInput = dom.querySelector<HTMLInputElement>(".dashboard-search input")!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      setter.call(searchInput, "0750");
      searchInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const searchCards = dom.querySelectorAll(".project-grid .project-card");
    expect(searchCards.length).toBe(1);
    expect(searchCards[0].querySelector(".project-card-title")?.textContent).toBe("Design 0750");

    // Clearing the search remounts the sentinel and observes it again so scrolling loads more than 48 cards.
    act(() => {
      setter.call(searchInput, "");
      searchInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(dom.querySelectorAll(".project-grid .project-card").length).toBe(48);
    const sentinelAfterClear = dom.querySelector(".project-grid-sentinel");
    expect(isElementObserved(sentinelAfterClear)).toBe(true);
    act(() => {
      triggerIntersect(sentinelAfterClear!);
    });
    expect(dom.querySelectorAll(".project-grid .project-card").length).toBe(96);
  }, 30_000);

  it("keeps observing the sentinel across tab switches, folder changes, and search clear with a design server", async () => {
    installMockIntersectionObserver();
    seedDesigns(120, { folderDesigns: 80 });
    const serverRoot = makeServerProjects(100);
    const serverSub = makeServerProjects(70, "Sub");
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/shared-projects")) {
        const isSub = url.includes("path=Sub");
        return {
          ok: true,
          status: 200,
          json: async () => ({
            enabled: true,
            path: isSub ? "Sub" : "",
            total: 170,
            folders: isSub ? [] : [{ name: "Sub", path: "Sub", count: 70 }],
            allFolders: ["Sub"],
            projects: isSub ? serverSub : serverRoot,
          }),
        } as Response;
      }
      return { ok: false, status: 404, json: async () => ({}) } as Response;
    }) as unknown as typeof fetch;

    const dom = await mountHome();

    // First load: browser tab has 200 local designs (> 170 server total) so browser opens first with 48 root cards.
    const designCards = () => dom.querySelectorAll(".project-grid .project-card:not(.server-folder-card)");
    const tabs = () => [...dom.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    expect(tabs().length).toBe(2);
    expect(designCards().length).toBe(48);
    const firstBrowserSentinel = dom.querySelector(".project-grid-sentinel")!;
    expect(isElementObserved(firstBrowserSentinel)).toBe(true);

    // Switch to Server tab: old browser sentinel observer must disconnect, new server sentinel must be observed.
    const serverTab = tabs().find((tab) => tab.textContent?.includes("170"))!;
    const browserTab = tabs().find((tab) => tab !== serverTab)!;
    act(() => {
      serverTab.click();
    });
    expect(isElementObserved(firstBrowserSentinel)).toBe(false);
    expect(designCards().length).toBe(48);
    const serverSentinel = dom.querySelector(".project-grid-sentinel")!;
    expect(isElementObserved(serverSentinel)).toBe(true);
    act(() => {
      triggerIntersect(serverSentinel);
    });
    expect(designCards().length).toBe(96);

    // Open a server subfolder with 70 designs: resets to 48 and sentinel stays observed.
    const serverFolderBtn = dom.querySelector<HTMLButtonElement>(".server-folder-card .project-card-open")!;
    await act(async () => {
      serverFolderBtn.click();
      await new Promise((resolve) => setTimeout(resolve, 40));
    });
    expect(designCards().length).toBe(48);
    const serverSubSentinel = dom.querySelector(".project-grid-sentinel")!;
    expect(isElementObserved(serverSubSentinel)).toBe(true);
    act(() => {
      triggerIntersect(serverSubSentinel);
    });
    expect(designCards().length).toBe(70);

    // Switch back to Browser tab: server observer disconnected, browser sentinel remounted and observed again.
    act(() => {
      browserTab.click();
    });
    expect(isElementObserved(serverSubSentinel)).toBe(false);
    expect(designCards().length).toBe(48);
    const secondBrowserSentinel = dom.querySelector(".project-grid-sentinel")!;
    expect(isElementObserved(secondBrowserSentinel)).toBe(true);
    act(() => {
      triggerIntersect(secondBrowserSentinel);
    });
    expect(designCards().length).toBe(96);

    // Open a local folder with 80 designs, load more, then return to root and verify sentinel observation.
    const localFolderBtn = dom.querySelector<HTMLButtonElement>(".server-folder-card .project-card-open")!;
    act(() => {
      localFolderBtn.click();
    });
    expect(designCards().length).toBe(48);
    const folderSentinel = dom.querySelector(".project-grid-sentinel")!;
    expect(isElementObserved(folderSentinel)).toBe(true);
    act(() => {
      triggerIntersect(folderSentinel);
    });
    expect(designCards().length).toBe(80);
    const trailRootBtn = dom.querySelector<HTMLButtonElement>(".store-trail button")!;
    act(() => {
      trailRootBtn.click();
    });
    expect(designCards().length).toBe(48);
    const rootAgainSentinel = dom.querySelector(".project-grid-sentinel")!;
    expect(isElementObserved(rootAgainSentinel)).toBe(true);
    act(() => {
      triggerIntersect(rootAgainSentinel);
    });
    expect(designCards().length).toBe(96);
  }, 30_000);

  it("observes the server sentinel when the server listing arrives late and auto-opens the Server tab", async () => {
    installMockIntersectionObserver();
    seedDesigns(60);
    const serverRoot = makeServerProjects(100);
    let resolveListing!: (value: Response) => void;
    const listingPromise = new Promise<Response>((resolve) => {
      resolveListing = resolve;
    });
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      if (String(input).includes("/api/shared-projects")) return listingPromise;
      return Promise.resolve({ ok: false, status: 404, json: async () => ({}) } as Response);
    }) as unknown as typeof fetch;

    const dom = await mountHome();
    // Before the server responds, Browser tab is shown with 48 cards and an observed sentinel.
    expect(dom.querySelectorAll(".project-grid .project-card").length).toBe(48);
    const initialBrowserSentinel = dom.querySelector(".project-grid-sentinel")!;
    expect(isElementObserved(initialBrowserSentinel)).toBe(true);

    // Server responds late with 100 designs (> 60 local): Dashboard auto-switches to the Server tab.
    await act(async () => {
      resolveListing({
        ok: true,
        status: 200,
        json: async () => ({
          enabled: true,
          path: "",
          total: 100,
          folders: [],
          allFolders: [],
          projects: serverRoot,
        }),
      } as Response);
      await new Promise((resolve) => setTimeout(resolve, 40));
    });

    expect(isElementObserved(initialBrowserSentinel)).toBe(false);
    expect(dom.querySelectorAll(".project-grid .project-card").length).toBe(48);
    const lateServerSentinel = dom.querySelector(".project-grid-sentinel")!;
    expect(isElementObserved(lateServerSentinel)).toBe(true);
    act(() => {
      triggerIntersect(lateServerSentinel);
    });
    expect(dom.querySelectorAll(".project-grid .project-card").length).toBe(96);
  }, 30_000);
});
