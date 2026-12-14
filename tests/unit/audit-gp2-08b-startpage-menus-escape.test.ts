// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  window.localStorage.clear();
  vi.restoreAllMocks();
});

async function mountHomeWithProject() {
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
    JSON.stringify([
      {
        id: "proj-1",
        name: "Test Cube",
        createdAt: 1700000000000,
        updatedAt: 1700000000000,
        shapes: 1,
        accent: "amber",
        revision: 1,
      },
    ]),
  );

  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);

  await act(async () => {
    root!.render(createElement(Home));
    await new Promise((r) => setTimeout(r, 50));
  });

  return () => {
    window.matchMedia = origMatchMedia;
    globalThis.fetch = origFetch;
  };
}

describe("Audit gp2-08b: start-page card menus and selection Escape handling", () => {
  it("closes an open card menu on Escape (marking it handled) and on outside pointerdown", async () => {
    const restore = await mountHomeWithProject();
    try {
      const trigger = host!.querySelector<HTMLButtonElement>(".project-menu-trigger");
      expect(trigger).not.toBeNull();

      // Open menu and close via Escape.
      act(() => trigger!.click());
      expect(host!.querySelector(".project-card-menu")).not.toBeNull();

      const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      act(() => {
        document.dispatchEvent(esc);
      });
      expect(host!.querySelector(".project-card-menu")).toBeNull();
      expect(esc.defaultPrevented).toBe(true);
      expect(escapeWasHandled(esc)).toBe(true);

      // Open menu again and close via outside pointerdown.
      act(() => trigger!.click());
      expect(host!.querySelector(".project-card-menu")).not.toBeNull();

      act(() => {
        document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      });
      expect(host!.querySelector(".project-card-menu")).toBeNull();
    } finally {
      restore();
    }
  });

  it("does not exit selection mode on already-handled Escape or IME composing Escape", async () => {
    const restore = await mountHomeWithProject();
    try {
      const selectBtn = Array.from(host!.querySelectorAll<HTMLButtonElement>("button")).find(
        (btn) => btn.textContent?.toLowerCase().includes("select"),
      );
      expect(selectBtn).toBeDefined();

      act(() => selectBtn!.click());
      expect(host!.querySelector(".dashboard-select-bar")).not.toBeNull();

      // Already-handled Escape (e.g. BackupStatusShield) must not exit selection mode.
      const handledEsc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      markEscapeHandled(handledEsc);
      act(() => {
        window.dispatchEvent(handledEsc);
      });
      expect(host!.querySelector(".dashboard-select-bar")).not.toBeNull();

      // IME composing Escape must not exit selection mode.
      const composingEsc = new KeyboardEvent("keydown", { key: "Escape", isComposing: true, bubbles: true, cancelable: true });
      act(() => {
        window.dispatchEvent(composingEsc);
      });
      expect(host!.querySelector(".dashboard-select-bar")).not.toBeNull();

      // Unhandled plain Escape exits selection mode.
      const plainEsc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      act(() => {
        window.dispatchEvent(plainEsc);
      });
      expect(host!.querySelector(".dashboard-select-bar")).toBeNull();
    } finally {
      restore();
    }
  });
});
