// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { writeProjectList } from "@/lib/designListStorage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const origMatchMedia = window.matchMedia;
const origFetch = globalThis.fetch;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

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
    await new Promise((resolve) => setTimeout(resolve, 60));
  });
  return host;
}

describe("Audit gp35-75: damaged or unreadable design list is never overwritten with []", () => {
  it("keeps damaged layerling.projects intact on mount and saves its raw text once under a single backup key", async () => {
    const now = Date.now();
    const brokenRaw = '[{"id":"p1","name":"Important Bracket"';
    window.localStorage.setItem("layerling.language", "en");
    window.localStorage.setItem("layerling.welcomeHidden", "1");
    window.localStorage.setItem("layerling.lostDesignsLookedFor", String(now));
    window.localStorage.setItem("layerling.projects", brokenRaw);

    const dom = await mountHome();

    // Must not overwrite the damaged list with "[]", and must keep one backup copy of the raw text.
    expect(window.localStorage.getItem("layerling.projects")).toBe(brokenRaw);
    expect(window.localStorage.getItem("layerling.projects.damaged")).toBe(brokenRaw);
    expect(dom.querySelector(".dashboard-notice")).toBeNull();

    // Remounting with another damaged payload keeps the one existing backup key without growing.
    act(() => root?.unmount());
    host?.remove();
    root = null;
    host = null;
    const secondBroken = '{"not":"an array"}';
    window.localStorage.setItem("layerling.projects", secondBroken);
    await mountHome();

    expect(window.localStorage.getItem("layerling.projects")).toBe(secondBroken);
    expect(window.localStorage.getItem("layerling.projects.damaged")).toBe(brokenRaw);
    const damagedKeys = Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i) ?? "")
      .filter((key) => key.includes("damaged"));
    expect(damagedKeys).toEqual(["layerling.projects.damaged"]);
  }, 30_000);

  it("refuses to overwrite an unreadable or damaged design list with [] in writeProjectList while still allowing normal writes", () => {
    const held = new Map<string, string>([["layerling.projects", "[null, 42]"]]);
    let failRead = false;
    const storage = {
      getItem: (key: string) => {
        if (failRead && key === "layerling.projects") throw new DOMException("Read failed", "SecurityError");
        return held.get(key) ?? null;
      },
      setItem: (key: string, value: string) => {
        held.set(key, value);
      },
    };

    // Damaged array of non-project entries: never overwritten with "[]", backed up once.
    expect(writeProjectList(storage, "layerling.projects", "[]")).toBe(false);
    expect(held.get("layerling.projects")).toBe("[null, 42]");
    expect(held.get("layerling.projects.damaged")).toBe("[null, 42]");

    // Unreadable list: never overwritten, even with a non-empty list.
    failRead = true;
    expect(writeProjectList(storage, "layerling.projects", "[]")).toBe(false);
    expect(writeProjectList(storage, "layerling.projects", '[{"id":"p2","name":"New"}]')).toBe(false);
    expect(held.get("layerling.projects")).toBe("[null, 42]");

    // Once readable again, writing a real non-empty design list succeeds while keeping the backup intact.
    failRead = false;
    expect(writeProjectList(storage, "layerling.projects", '[{"id":"p2","name":"New"}]')).toBe(true);
    expect(held.get("layerling.projects")).toBe('[{"id":"p2","name":"New"}]');
    expect(held.get("layerling.projects.damaged")).toBe("[null, 42]");

    // Deleting the last design from a valid list still writes "[]".
    expect(writeProjectList(storage, "layerling.projects", "[]")).toBe(true);
    expect(held.get("layerling.projects")).toBe("[]");
  });
});
