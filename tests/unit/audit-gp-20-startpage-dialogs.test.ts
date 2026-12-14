// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";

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

describe("Audit gp-20: start-page confirmation dialogs are movable and trap Tab", () => {
  it("keeps Tab/Shift+Tab inside the New Folder dialog and renders a movable header", async () => {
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
      const header = dialog!.querySelector<HTMLElement>("header.movable");
      expect(header).not.toBeNull();

      // Focus the last focusable button (Cancel or Save) and press Tab: must wrap to first focusable inside dialog.
      const focusables = Array.from(dialog!.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input:not([disabled])"));
      expect(focusables.length).toBeGreaterThanOrEqual(2);
      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      act(() => last.focus());
      expect(document.activeElement).toBe(last);
      const tabForward = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
      act(() => {
        document.dispatchEvent(tabForward);
      });
      expect(tabForward.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(first);

      const tabBack = new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true });
      act(() => {
        document.dispatchEvent(tabBack);
      });
      expect(tabBack.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(last);
    } finally {
      window.matchMedia = origMatchMedia;
      globalThis.fetch = origFetch;
    }
  });

  it("wraps all 16 start-page confirmation dialogs in DashboardConfirmDialog", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    const expectedIds = [
      "empty-project-title",
      "backup-settings-title",
      "delete-designs-title",
      "history-cut-project-title",
      "delete-project-title",
      "take-shared-project-title",
      "delete-shared-project-title",
      "rename-project-title",
      "describe-project-title",
      "move-project-title",
      "move-store-folder-title",
      "delete-folder-title",
      "local-folder-title",
      "delete-local-folder-title",
      "move-design-title",
      "new-folder-title",
    ];
    for (const id of expectedIds) {
      expect(source).toContain(`labelledBy="${id}"`);
    }
    // Only DashboardConfirmDialog itself renders the raw overlay section.
    const rawOverlays = source.match(/<section[^>]*className="dashboard-confirm-overlay"/g) ?? [];
    expect(rawOverlays).toHaveLength(1);
  });
});
