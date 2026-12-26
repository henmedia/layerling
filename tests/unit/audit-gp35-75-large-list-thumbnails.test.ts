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

function seedDesigns(count: number) {
  const now = Date.now();
  window.localStorage.setItem("layerling.language", "en");
  window.localStorage.setItem("layerling.welcomeHidden", "1");
  window.localStorage.setItem("layerling.lostDesignsLookedFor", String(now));
  window.localStorage.setItem("layerling.designFolders", "[]");
  window.localStorage.setItem("layerling.designFavorites", JSON.stringify({ browser: [], server: [] }));
  const projects = Array.from({ length: count }, (_, i) => ({
    id: `big-${i}`,
    name: `Design ${String(i).padStart(4, "0")}`,
    createdAt: now - (count - i) * 60_000,
    updatedAt: now - i * 1_000,
    shapes: 1,
    accent: (["cyan", "green", "gold", "red"] as const)[i % 4],
    revision: 1,
    thumbnailUrl: `/api/thumb?id=big-${i}`,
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
  });
});
