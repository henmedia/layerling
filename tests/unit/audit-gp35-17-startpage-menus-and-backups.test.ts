// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { FileBackupsDialog } from "@/components/FileBackupsDialog";
import { FavoriteDesignsSection } from "@/components/FavoriteDesignsSection";
import { escapeWasHandled } from "@/lib/escapeHandled";

vi.mock("@/lib/fileBackups", async (original) => ({
  ...(await original<typeof import("@/lib/fileBackups")>()),
  listFileBackups: vi.fn(async () => [{
    id: "b1",
    projectId: "p1",
    projectName: "Bracket",
    kind: "snapshot" as const,
    createdAt: 1700000000000,
    size: 4096,
  }]),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  document.body.innerHTML = "";
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("Audit gp35-17: FileBackupsDialog accessible name and start-page card menu keyboard access", () => {
  it("FileBackupsDialog Open button has explicit aria-label so narrow screens hiding its span keep its accessible name", async () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root!.render(createElement(FileBackupsDialog, { onOpen: vi.fn(), onClose: vi.fn() }));
      await new Promise((r) => setTimeout(r, 20));
    });

    const openBtn = host.querySelector<HTMLButtonElement>(".file-backup-open");
    expect(openBtn).not.toBeNull();
    expect(openBtn!.getAttribute("aria-label")?.trim().length).toBeGreaterThan(0);
  });

  it("FavoriteDesignsSection menu trigger declares aria-haspopup=menu", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root!.render(createElement(FavoriteDesignsSection, {
        viewMode: "grid",
        cardMenuClass: "project-card-menu",
        items: [{
          key: "fav-1",
          name: "Box",
          preview: null,
          meta: null,
          optionsLabel: "Options for Box",
          optionsTitle: "Options",
          menuLabel: "Menu for Box",
          menuOpen: false,
          onOpen: vi.fn(),
          onToggleMenu: vi.fn(),
          menu: null,
        }],
      }));
    });

    const trigger = host.querySelector<HTMLButtonElement>(".project-menu-trigger");
    expect(trigger?.getAttribute("aria-haspopup")).toBe("menu");
  });

  it("Start-page card menu supports aria-haspopup=menu, arrow keys, and restores focus to trigger on Escape", async () => {
    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;

    window.localStorage.setItem(
      "layerling.projects",
      JSON.stringify([{
        id: "proj-1",
        name: "Test Cube",
        createdAt: 1700000000000,
        updatedAt: 1700000000000,
        shapes: 1,
        accent: "amber",
        revision: 1,
      }]),
    );

    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    try {
      await act(async () => {
        root!.render(createElement(Home));
        await new Promise((r) => setTimeout(r, 50));
      });

      const trigger = host.querySelector<HTMLButtonElement>(".project-menu-trigger")!;
      expect(trigger.getAttribute("aria-haspopup")).toBe("menu");

      trigger.focus();
      act(() => trigger.click());

      const menu = host.querySelector<HTMLElement>(".project-card-menu")!;
      expect(menu).not.toBeNull();
      const items = Array.from(menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)'));
      expect(items.length).toBeGreaterThan(1);

      // ArrowDown walks into and through the menu items.
      act(() => {
        trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
      });
      expect(document.activeElement).toBe(items[0]);
      act(() => {
        items[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
      });
      expect(document.activeElement).toBe(items[1]);

      // Escape closes the menu and restores focus to its trigger button.
      const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      act(() => { items[1].dispatchEvent(esc); });
      expect(host.querySelector(".project-card-menu")).toBeNull();
      expect(escapeWasHandled(esc)).toBe(true);
      expect(document.activeElement).toBe(trigger);
    } finally {
      window.matchMedia = origMatchMedia;
      globalThis.fetch = origFetch;
    }
  });
});
