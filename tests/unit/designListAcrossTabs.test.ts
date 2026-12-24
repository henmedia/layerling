// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { deletedDesignIds, markDesignsDeleted, MAX_DELETED_DESIGN_MARKS, withDesignsOfOtherTabs } from "@/lib/designListAcrossTabs";

/*
 * Every tab writes the whole list of designs. One that had not heard of another tab's new design took it out of the
 * list, and the tab that had it open fell back to the start page (#3049).
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const KEY = "layerling.projects";
const MARKS = "layerling.deletedDesigns";
const card = (id: string) => ({ id, name: `Design ${id}`, createdAt: 1, updatedAt: 1, revision: 1, shapes: 0, accent: "amber" });
const storedIds = () => (JSON.parse(localStorage.getItem(KEY) ?? "[]") as { id: string }[]).map((entry) => entry.id).sort();
const shown = () => [...host!.querySelectorAll(".project-card")].map((entry) => /Design ([a-z]+\d?)/.exec(entry.textContent ?? "")?.[1]).sort();

let root: Root | null = null;
let host: HTMLElement | null = null;
const saved = { fetch: globalThis.fetch, matchMedia: window.matchMedia };
const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 60)); });

async function openWith(...ids: string[]) {
  localStorage.setItem(KEY, JSON.stringify(ids.map(card)));
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(createElement(Home)));
  await settle();
}
/** Another tab writes its list, and this one hears of it. */
async function otherTabWrites(...ids: string[]) {
  const list = JSON.stringify(ids.map(card));
  localStorage.setItem(KEY, list);
  await act(async () => void window.dispatchEvent(new StorageEvent("storage", { key: KEY, newValue: list })));
  await settle();
}

beforeEach(() => {
  localStorage.clear();
  window.matchMedia = vi.fn((media: string) => ({ matches: false, media, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia;
  globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
});
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  Object.assign(globalThis, { fetch: saved.fetch });
  window.matchMedia = saved.matchMedia;
});

describe("the list of designs in several tabs (#3049)", () => {
  it("writes a design another tab has added, also before it has heard of it", async () => {
    await openWith("a");
    localStorage.setItem(KEY, JSON.stringify([card("b"), card("a")]));
    const create = [...host!.querySelectorAll("button")].find((button) => /Create new 3D design/.test(`${button.textContent}${button.ariaLabel}`));
    await act(async () => create!.click());
    await settle();
    expect(storedIds()).toHaveLength(3);
    expect(storedIds()).toEqual(expect.arrayContaining(["a", "b"]));
  });

  it("puts its own design back when another tab writes a list without it", async () => {
    await openWith("a", "b");
    await otherTabWrites("a", "c");
    expect(storedIds()).toEqual(["a", "b", "c"]);
    expect(shown()).toEqual(["a", "b", "c"]);
  });

  it("lets go of a design another tab has deleted", async () => {
    await openWith("a", "gone1");
    localStorage.setItem(MARKS, JSON.stringify(["gone1"]));
    await otherTabWrites("a");
    expect(storedIds()).toEqual(["a"]);
    expect(shown()).toEqual(["a"]);
  });

  it("does not take a deleted design back from a tab that still lists it", async () => {
    await openWith("a");
    localStorage.setItem(MARKS, JSON.stringify(["gone2"]));
    await otherTabWrites("a", "gone2");
    expect(storedIds()).toEqual(["a"]);
    expect(shown()).toEqual(["a"]);
  });
});

describe("marks of deleted designs", () => {
  const memory = (first: string | null = null) => {
    let value = first;
    return { getItem: () => value, setItem: (_key: string, next: string) => void (value = next) };
  };

  it("keeps the marks of other tabs and only the newest ones", () => {
    const storage = memory(JSON.stringify(["other"]));
    markDesignsDeleted(storage, ["mine"]);
    expect(JSON.parse(storage.getItem()!)).toEqual(["other", "mine"]);
    markDesignsDeleted(storage, Array.from({ length: MAX_DELETED_DESIGN_MARKS }, (_, index) => `n${index}`));
    expect(JSON.parse(storage.getItem()!)).toHaveLength(MAX_DELETED_DESIGN_MARKS);
    expect(JSON.parse(storage.getItem()!)[0]).toBe("n0");
  });

  it("knows what this tab deleted where the storage takes nothing, and reads past a broken value", () => {
    markDesignsDeleted({ getItem: () => "{", setItem: () => { throw new DOMException("full", "QuotaExceededError"); } }, ["refused"]);
    expect(deletedDesignIds(memory("{")).has("refused")).toBe(true);
    expect(deletedDesignIds(memory("[1,null]")).has("1")).toBe(false);
  });

  it("joins two lists without a design twice", () => {
    const own = { id: "a", from: "own" };
    const joined = withDesignsOfOtherTabs([own, { id: "x", from: "own" }], [{ id: "a", from: "other" }, { id: "b", from: "other" }], new Set(["x"]));
    expect(joined).toEqual([{ id: "b", from: "other" }, own]);
  });
});
