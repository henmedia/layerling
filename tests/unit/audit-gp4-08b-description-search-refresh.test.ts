// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { writeDesignDescription } from "@/lib/designDescription";
import Home from "@/app/page";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

function setReactInputValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")!.set!;
  setter.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("Audit gp4-08b: start-page search hits follow a saved description", () => {
  it("drops a card from active search hits as soon as its matching description is changed", async () => {
    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({ enabled: false }),
    })) as unknown as typeof fetch;

    try {
      window.localStorage.setItem(
        "layerling.projects",
        JSON.stringify([
          { id: "design-a", name: "Bracket", updatedAt: 1700000002000, createdAt: 1700000001000, shapeCount: 1, shapes: [] },
          { id: "design-b", name: "Spacer", updatedAt: 1700000001000, createdAt: 1700000001000, shapeCount: 1, shapes: [] },
        ]),
      );
      writeDesignDescription("design-a", "Fits the blue widget housing");
      writeDesignDescription("design-b", "Plain spacer ring");

      host = document.createElement("div");
      document.body.appendChild(host);
      root = createRoot(host);

      await act(async () => {
        root!.render(createElement(Home));
        await new Promise((r) => setTimeout(r, 40));
      });

      const searchInput = host.querySelector<HTMLInputElement>(".dashboard-search input");
      expect(searchInput).not.toBeNull();
      await act(async () => {
        setReactInputValue(searchInput!, "widget");
        await Promise.resolve();
      });

      expect(host.querySelectorAll(".project-card").length).toBe(1);

      // Open the card's description dialog and remove the search term.
      const trigger = host.querySelector<HTMLButtonElement>(".project-menu-trigger");
      expect(trigger).not.toBeNull();
      await act(async () => {
        trigger!.click();
        await Promise.resolve();
      });

      const menuItems = Array.from(host.querySelectorAll<HTMLButtonElement>('.project-card-menu [role="menuitem"]'));
      const descBtn = menuItems.find((item) => item.textContent?.toLowerCase().includes("description") || item.textContent?.toLowerCase().includes("beschreibung"));
      expect(descBtn).toBeTruthy();
      await act(async () => {
        descBtn!.click();
        await Promise.resolve();
      });
      // The window is loaded when it is first opened (lazyPanel). React draws it when an `act` ends, so each look has one of its own.
      await vi.waitFor(async () => {
        await act(async () => { await new Promise((done) => setTimeout(done, 20)); });
        if (!host!.querySelector(".design-details-dialog")) throw new Error("not open yet");
      }, { timeout: 10_000 });

      const textarea = host.querySelector<HTMLTextAreaElement>(".dashboard-description-dialog textarea");
      expect(textarea).not.toBeNull();
      await act(async () => {
        setReactInputValue(textarea!, "Fits the plain housing");
        await Promise.resolve();
      });

      await act(async () => {
        host!.querySelector<HTMLButtonElement>(".dashboard-description-dialog .dashboard-confirm-save")!.click();
        await Promise.resolve();
      });

      expect(host.querySelector(".dashboard-description-dialog")).toBeNull();
      expect(host.querySelectorAll(".project-card").length).toBe(0);
    } finally {
      window.matchMedia = origMatchMedia;
      globalThis.fetch = origFetch;
    }
  });
});
