// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DesignTabs } from "@/components/DesignTabs";
import { FavoriteDesignsSection } from "@/components/FavoriteDesignsSection";
import Home from "@/app/page";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const origMatchMedia = window.matchMedia;
const origFetch = globalThis.fetch;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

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

describe("Audit gp35-75: RTL card titles and DesignTabs arrow-key navigation", () => {
  it("switches and focuses tabs in DesignTabs with ArrowRight, ArrowLeft, Home, and End", () => {
    const onSelect = vi.fn();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root!.render(createElement(DesignTabs<"home" | "shared">, {
        tabs: [
          { id: "home", label: "Browser (2)", count: 2 },
          { id: "shared", label: "Server (1)", count: 1 },
        ],
        active: "home",
        onSelect,
        children: null,
      }));
    });

    const tabs = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    expect(tabs.length).toBe(2);

    tabs[0].focus();
    act(() => {
      tabs[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    });
    expect(onSelect).toHaveBeenLastCalledWith("shared");
    expect(document.activeElement).toBe(tabs[1]);

    act(() => {
      tabs[1].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true }));
    });
    expect(onSelect).toHaveBeenLastCalledWith("home");
    expect(document.activeElement).toBe(tabs[0]);

    act(() => {
      tabs[0].dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true, cancelable: true }));
    });
    expect(onSelect).toHaveBeenLastCalledWith("shared");
    expect(document.activeElement).toBe(tabs[1]);

    act(() => {
      tabs[1].dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true, cancelable: true }));
    });
    expect(onSelect).toHaveBeenLastCalledWith("home");
    expect(document.activeElement).toBe(tabs[0]);
  });

  it("leaves modified Arrow, Home, and End shortcuts in DesignTabs to the browser", () => {
    const onSelect = vi.fn();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root!.render(createElement(DesignTabs<"home" | "shared">, {
        tabs: [
          { id: "home", label: "Browser (2)", count: 2 },
          { id: "shared", label: "Server (1)", count: 1 },
        ],
        active: "home",
        onSelect,
        children: null,
      }));
    });

    const tabs = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    tabs[0].focus();

    const shortcuts: KeyboardEventInit[] = [
      { key: "ArrowLeft", altKey: true },
      { key: "ArrowRight", altKey: true },
      { key: "Home", altKey: true },
      { key: "ArrowLeft", metaKey: true },
      { key: "ArrowRight", ctrlKey: true },
      { key: "End", shiftKey: true },
    ];
    for (const init of shortcuts) {
      const event = new KeyboardEvent("keydown", { ...init, bubbles: true, cancelable: true });
      act(() => {
        tabs[0].dispatchEvent(event);
      });
      expect(event.defaultPrevented).toBe(false);
    }
    expect(onSelect).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(tabs[0]);
  });

  it("sets dir=auto on design, folder, and favourite card titles so RTL names keep proper bidi order", async () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;

    const now = Date.now();
    window.localStorage.setItem("layerling.language", "en");
    window.localStorage.setItem("layerling.welcomeHidden", "1");
    window.localStorage.setItem("layerling.lostDesignsLookedFor", String(now));
    window.localStorage.setItem("layerling.designFolders", JSON.stringify([
      { id: "f1", name: "تصميم عربي", parentId: null, createdAt: now - 2000 },
    ]));
    window.localStorage.setItem("layerling.designFavorites", JSON.stringify({ browser: ["p1"], server: [] }));
    window.localStorage.setItem("layerling.projects", JSON.stringify([
      { id: "p1", name: "עיצוב תלת ממד 42", createdAt: now - 1000, updatedAt: now - 1000, shapes: 1, accent: "cyan", revision: 1 },
    ]));

    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root!.render(createElement(Home));
      await new Promise((resolve) => setTimeout(resolve, 60));
    });

    const titles = [...host.querySelectorAll(".project-card-title")];
    expect(titles.length).toBeGreaterThanOrEqual(3); // favourite + folder + local card
    for (const title of titles) {
      expect(title.getAttribute("dir")).toBe("auto");
    }

    // Direct check on FavoriteDesignsSection as well
    act(() => {
      root!.render(createElement(FavoriteDesignsSection, {
        viewMode: "grid",
        cardMenuClass: "project-card-menu",
        items: [{
          key: "fav-rtl",
          name: "تصميم 123",
          preview: null,
          meta: null,
          optionsLabel: "Options",
          optionsTitle: "Options",
          menuLabel: "Menu",
          menuOpen: false,
          onOpen: vi.fn(),
          onToggleMenu: vi.fn(),
          menu: null,
        }],
      }));
    });
    expect(host.querySelector(".project-card-title")?.getAttribute("dir")).toBe("auto");
  });
});
