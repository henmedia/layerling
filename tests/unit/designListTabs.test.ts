// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DELETED_DESIGN_PREFIX, isDesignMarkedDeleted, joinDesignLists, markDesignsDeleted, pruneDeletedDesignMarks, stampChangedCards, withDesignsOfOtherTabs, withNewerCard,
} from "@/lib/designListStorage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Card = { id: string; name: string; folderId?: string | null; cardAt?: number };
const card = (id: string, more: Partial<Card> = {}): Card => ({ id, name: id, ...more });
const never = () => false;

describe("the list of designs with several tabs open (#3049)", () => {
  it("keeps a design the other tab's list lacks, and leaves out what was deleted", () => {
    const joined = joinDesignLists([card("b"), card("gone")], [card("a"), card("b"), card("gone"), card("left")], (id) => id === "gone" || id === "left");
    expect(joined.map((design) => design.id)).toEqual(["a", "b"]);
    expect(joinDesignLists([], [card("a")], never).map((design) => design.id)).toEqual(["a"]);
  });

  it("takes up designs only the stored list has, and is the same list when there are none", () => {
    const mine = [card("a")];
    expect(withDesignsOfOtherTabs(mine, [card("b"), card("a")]).map((design) => design.id)).toEqual(["b", "a"]);
    expect(withDesignsOfOtherTabs(mine, [card("a")])).toBe(mine);
  });

  it("the name and the folder set last win, whichever tab writes last", () => {
    const [renamed] = stampChangedCards([card("a")], [card("a", { name: "New" })], 100);
    expect(renamed).toEqual({ id: "a", name: "New", cardAt: 100 });
    expect(withNewerCard(card("a"), renamed).name).toBe("New");
    expect(withNewerCard(renamed, card("a")).name).toBe("New");
    const [moved] = stampChangedCards([renamed], [{ ...renamed, folderId: "f" }], 50);
    expect([moved.cardAt, joinDesignLists([renamed], [moved], never)[0].folderId]).toEqual([101, "f"]);
    // The name of a server design goes with its file, never alone.
    const onServer = { ...card("a"), sharedProject: { fileName: "a.lyl", revision: "r1" } };
    expect(withNewerCard(onServer, { ...renamed, sharedProject: { fileName: "New.lyl", revision: "r2" } })).toBe(onServer);
    const same = card("a", { folderId: null });
    expect(stampChangedCards([card("a")], [same], 100)[0]).toBe(same);
  });

  it("a mark per deleted design; one that does not fit is reported, an old one goes", () => {
    localStorage.clear();
    const full = { setItem: () => { throw new DOMException("full", "QuotaExceededError"); } };
    expect(markDesignsDeleted(["a", "b"], full)).toEqual(["a", "b"]);
    expect(markDesignsDeleted(["a"], localStorage, 1)).toEqual([]);
    expect(markDesignsDeleted(["b"], localStorage)).toEqual([]);
    localStorage.setItem("layerling.other", "1");
    pruneDeletedDesignMarks();
    expect(["a", "b"].map((id) => isDesignMarkedDeleted(id, localStorage))).toEqual([false, true]);
    expect(localStorage.getItem("layerling.other")).toBe("1");
    localStorage.clear();
  });
});

describe("the start page with a second tab (#3049)", () => {
  const KEY = "layerling.projects";
  const design = (id: string, more = {}) => ({ id, name: id, createdAt: Date.now(), updatedAt: 1, revision: 1, shapes: 1, accent: "gold", ...more });
  const stored = () => (JSON.parse(localStorage.getItem(KEY) ?? "[]") as Card[]);
  const ids = () => stored().map((entry) => entry.id).sort();
  let root: Root | null = null;
  let host: HTMLElement;
  let writes = 0;

  /** What the other tab does: its value is there, and this tab hears of it. */
  const otherTab = (key: string, value: string, heard = value) => act(async () => {
    localStorage.setItem(key, value);
    window.dispatchEvent(new StorageEvent("storage", { key, newValue: heard }));
    await new Promise((done) => setTimeout(done, 30));
  });

  beforeEach(async () => {
    localStorage.clear();
    window.matchMedia = vi.fn().mockImplementation((media: string) => ({ matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    localStorage.setItem(KEY, JSON.stringify([design("a"), design("b")]));
    const { default: Home } = await import("@/app/page");
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(Home));
      await new Promise((done) => setTimeout(done, 60));
    });
    writes = 0;
    const set = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === KEY) writes += 1;
      set.call(this, key, value);
    });
  });
  afterEach(() => {
    act(() => root?.unmount());
    host.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("a list without this tab's design gets it back, once", async () => {
    await otherTab(KEY, JSON.stringify([design("c"), design("b")]));
    expect(ids()).toEqual(["a", "b", "c"]);
    // The other tab's write and the one that puts "a" back.
    expect(writes).toBe(2);
    await otherTab(KEY, localStorage.getItem(KEY)!);
    expect(writes).toBe(3);
  });

  it("a design deleted in the other tab stays deleted, also when a third tab writes it once more", async () => {
    const before = localStorage.getItem(KEY)!;
    localStorage.setItem(`${DELETED_DESIGN_PREFIX}a`, String(Date.now()));
    await otherTab(KEY, JSON.stringify([design("b")]));
    expect(ids()).toEqual(["b"]);
    await otherTab(KEY, before);
    expect(ids()).toEqual(["b"]);
    expect([...host.querySelectorAll(".project-card")].length).toBe(1);
  });

  it("a list this tab has written over is taken from the event", async () => {
    await otherTab(KEY, localStorage.getItem(KEY)!, JSON.stringify([design("c"), design("a"), design("b")]));
    expect(ids()).toEqual(["a", "b", "c"]);
  });

  it("a rename in the other tab survives a later list with the old name", async () => {
    const old = localStorage.getItem(KEY)!;
    await otherTab(KEY, JSON.stringify([design("a", { name: "Renamed", cardAt: 5 }), design("b")]));
    await otherTab(KEY, old);
    expect(stored().find((entry) => entry.id === "a")?.name).toBe("Renamed");
  });
});
