// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { escapeWasHandled } from "@/lib/escapeHandled";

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

describe("audit 08b: start page dialogs Escape and modal behaviour", () => {
  it("closes localFolderDialog on Escape even when focus is outside its input", async () => {
    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;

    try {
      host = document.createElement("div");
      document.body.appendChild(host);
      root = createRoot(host);

      await act(async () => {
        root!.render(createElement(Home));
        await new Promise((r) => setTimeout(r, 50));
      });

      const newFolderBtn = Array.from(host.querySelectorAll<HTMLButtonElement>("button")).find(
        (btn) => btn.textContent?.toLowerCase().includes("new folder"),
      );
      expect(newFolderBtn).toBeDefined();

      act(() => {
        newFolderBtn!.click();
      });
      const dialog = host.querySelector<HTMLElement>('[aria-labelledby="local-folder-title"]');
      expect(dialog).not.toBeNull();

      // Move focus to the Cancel button (outside the <input>), then press Escape.
      const cancelBtn = dialog!.querySelector<HTMLButtonElement>(".dashboard-confirm-cancel")!;
      act(() => {
        cancelBtn.focus();
      });
      const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      act(() => {
        cancelBtn.dispatchEvent(esc);
      });

      expect(host.querySelector('[aria-labelledby="local-folder-title"]')).toBeNull();
      expect(esc.defaultPrevented).toBe(true);
      expect(escapeWasHandled(esc)).toBe(true);
    } finally {
      window.matchMedia = origMatchMedia;
      globalThis.fetch = origFetch;
    }
  });
});
