// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ServerDescription } from "@/lib/serverDescription";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const pendingSaves: Array<{
  fileName: string;
  resolve: (result: { fileName: string; revision: string }) => void;
}> = [];

vi.mock("@/lib/serverDescription", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/serverDescription")>();
  return {
    ...actual,
    loadServerDescription: vi.fn(async (_url: string, revision: string): Promise<ServerDescription> => ({
      description: `desc-${revision}`,
      revision,
      packageBytes: new Uint8Array(),
    })),
    saveServerDescription: vi.fn((_url: string, fileName: string) => new Promise<{ fileName: string; revision: string }>((resolve) => {
      pendingSaves.push({ fileName, resolve });
    })),
  };
});

import Home from "@/app/page";

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  pendingSaves.length = 0;
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("Audit gp2-08b: shared description save race across close/reopen", () => {
  it("allows saving another shared design's description after closing a pending save, and ignores the older save settling", async () => {
    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/shared-projects")) {
        return {
          ok: true,
          json: async () => ({
            enabled: true,
            path: "",
            total: 2,
            folders: [],
            allFolders: [],
            projects: [
              { fileName: "alpha.lyl", name: "Alpha", path: "", revision: "rev-a", updatedAt: 1700000002000, size: 100, shapes: 1 },
              { fileName: "beta.lyl", name: "Beta", path: "", revision: "rev-b", updatedAt: 1700000001000, size: 100, shapes: 1 },
            ],
          }),
        } as unknown as Response;
      }
      return { ok: false, json: async () => ({}) } as unknown as Response;
    }) as unknown as typeof fetch;

    try {
      host = document.createElement("div");
      document.body.appendChild(host);
      root = createRoot(host);

      await act(async () => {
        root!.render(createElement(Home));
        await new Promise((r) => setTimeout(r, 40));
      });

      // Switch to the server tab if not already active.
      const tabs = Array.from(host.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
      const serverTab = tabs.find((tab) => tab.textContent?.includes("2"));
      if (serverTab && serverTab.getAttribute("aria-selected") !== "true") {
        await act(async () => {
          serverTab.click();
          await Promise.resolve();
        });
      }

      const openDescriptionForCard = async (cardIndex: number) => {
        const triggers = host!.querySelectorAll<HTMLButtonElement>(".project-menu-trigger");
        expect(triggers.length).toBeGreaterThan(cardIndex);
        await act(async () => {
          triggers[cardIndex].click();
          await Promise.resolve();
        });
        const menuItems = Array.from(host!.querySelectorAll<HTMLButtonElement>('.project-card-menu [role="menuitem"]'));
        const descBtn = menuItems.find((item) => item.textContent?.toLowerCase().includes("description") || item.textContent?.toLowerCase().includes("beschreibung"));
        expect(descBtn).toBeTruthy();
        await act(async () => {
          descBtn!.click();
          await new Promise((r) => setTimeout(r, 10));
        });
        expect(host!.querySelector(".dashboard-description-dialog")).not.toBeNull();
      };

      // Open Alpha's description and start saving.
      await openDescriptionForCard(0);
      await act(async () => {
        host!.querySelector<HTMLButtonElement>(".dashboard-description-dialog .dashboard-confirm-save")!.click();
        await Promise.resolve();
      });
      expect(pendingSaves.length).toBe(1);
      expect(pendingSaves[0].fileName).toBe("alpha.lyl");

      // Cancel/close Alpha's dialog while its save is still in flight.
      await act(async () => {
        host!.querySelector<HTMLButtonElement>(".dashboard-description-dialog .dashboard-confirm-cancel")!.click();
        await Promise.resolve();
      });
      expect(host!.querySelector(".dashboard-description-dialog")).toBeNull();

      // Open Beta's description and click Save before Alpha's save finishes.
      await openDescriptionForCard(1);
      await act(async () => {
        host!.querySelector<HTMLButtonElement>(".dashboard-description-dialog .dashboard-confirm-save")!.click();
        await Promise.resolve();
      });
      expect(pendingSaves.length).toBe(2);
      expect(pendingSaves[1].fileName).toBe("beta.lyl");

      // Alpha's earlier save finishes: must NOT close Beta's dialog or clear Beta's saving guard.
      await act(async () => {
        pendingSaves[0].resolve({ fileName: "alpha.lyl", revision: "rev-a2" });
        await new Promise((r) => setTimeout(r, 10));
      });
      expect(host!.querySelector(".dashboard-description-dialog")).not.toBeNull();

      // Clicking Save on Beta again while Beta's save is still in flight must be ignored (no 3rd save).
      await act(async () => {
        host!.querySelector<HTMLButtonElement>(".dashboard-description-dialog .dashboard-confirm-save")!.click();
        await Promise.resolve();
      });
      expect(pendingSaves.length).toBe(2);

      // Beta's save finishes: closes Beta's dialog.
      await act(async () => {
        pendingSaves[1].resolve({ fileName: "beta.lyl", revision: "rev-b2" });
        await new Promise((r) => setTimeout(r, 10));
      });
      expect(host!.querySelector(".dashboard-description-dialog")).toBeNull();
    } finally {
      window.matchMedia = origMatchMedia;
      globalThis.fetch = origFetch;
    }
  });
});
