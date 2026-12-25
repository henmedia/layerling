// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DELETED_DESIGN_PREFIX, isDesignMarkedDeleted, joinDesignLists, markDesignsDeleted, mergedForStorage, pruneDeletedDesignMarks, sameListBesidesTimes, stampChangedCards, stampChangedFiles, withDesignsOfOtherTabs, withNewerCard, withNewerState,
} from "@/lib/designListStorage";
import { joinDesignFolders, moveDesignFolder, normalizeDesignFolders, renameDesignFolder, stampChangedFolders, type DesignFolder } from "@/lib/designFolders";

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

  /* Antigravity's second round, gap 5a: taken off the server at 30, a rename from before it was tied took the name back. */
  it("a name from before a design was taken off the server is an older one, one from after it wins, whichever tab joins", () => {
    const off = { ...card("a", { name: "From the server", folderId: null }), sharedAt: 30 };
    const both = (other: Card & { sharedAt?: number }) => [withNewerState(off, other), withNewerState(other, off)].map(({ name, folderId }) => [name, folderId ?? null]);
    const earlier = { ...card("a", { name: "Earlier", folderId: "f", cardAt: 10 }), sharedAt: 0 };
    expect(both(earlier)).toEqual([["From the server", null], ["From the server", null]]);
    const [later] = stampChangedCards([earlier], [{ ...earlier, name: "Later" }], 40);
    expect(both(later)).toEqual([["Later", "f"], ["Later", "f"]]);
    // Named again in the tab that took it off, by a clock that runs behind.
    const [again] = stampChangedCards([off], [{ ...off, name: "Again" }], 5);
    expect(again.cardAt).toBe(31);
    expect([withNewerState(again, earlier), withNewerState(earlier, again), withNewerState(off, again)].map(({ name }) => name)).toEqual(["Again", "Again", "Again"]);
    // A tab that runs an older layerling names no time at all.
    const untold = card("a", { name: "Earlier" });
    for (const known of [off, { ...off, cardAt: 10 }]) expect([withNewerState(untold, known), withNewerState(known, untold)].map(({ name }) => name)).toEqual(["From the server", "From the server"]);
    // A tab that still has it on the server hears that it no longer is, with its name.
    const tied = { ...card("a", { name: "Tied", cardAt: 35 }), sharedAt: 20, sharedProject: { fileName: "Tied.lyl", revision: "r1" } };
    expect(withNewerState(tied, off)).toMatchObject({ name: "From the server", sharedAt: 30 });
    expect(withNewerState(tied, off).sharedProject).toBeUndefined();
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

describe("the folders with several tabs open (#3049)", () => {
  const folder = (id: string, more: Partial<DesignFolder> = {}): DesignFolder => ({ id, name: id, parentId: null, createdAt: 1, ...more });

  it("keeps a folder only one tab knows, leaves out a deleted one, and what was inside it moves to the top level", () => {
    const joined = joinDesignFolders([folder("b"), folder("gone")], [folder("a"), folder("b"), folder("in", { parentId: "gone" })], (id) => id === "gone");
    expect(joined).toEqual([folder("a"), folder("in"), folder("b")]);
  });

  it("the name and the place set last win; the time is noted and kept in the list", () => {
    const list = [folder("a"), folder("b")];
    const renamed = stampChangedFolders(list, renameDesignFolder(list, "a", "New"), 100);
    expect(renamed).toEqual([folder("a", { name: "New", changedAt: 100 }), folder("b")]);
    const moved = stampChangedFolders(renamed, moveDesignFolder(renamed, "a", "b"), 50);
    expect(moved[0]).toMatchObject({ name: "New", parentId: "b", changedAt: 101 });
    expect(normalizeDesignFolders(JSON.parse(JSON.stringify(moved)))).toEqual(moved);
    expect(joinDesignFolders(list, moved, never)).toEqual(moved);
    expect(joinDesignFolders(moved, renamed, never)).toEqual(moved);
  });

  it("two folders moved into each other in two tabs do not end in a loop", () => {
    const joined = joinDesignFolders([folder("a", { parentId: "b", changedAt: 5 }), folder("b")], [folder("a"), folder("b", { parentId: "a", changedAt: 6 })], never);
    expect(joined.filter((entry) => entry.parentId === null)).toHaveLength(1);
  });

  it("a list that lacks only the times is the same list; one with another name is not", () => {
    const list = [folder("a", { name: 'x,"changedAt":5', changedAt: 7 })];
    expect(sameListBesidesTimes(JSON.stringify([{ ...list[0], changedAt: undefined }]), JSON.stringify(list))).toBe(true);
    expect(sameListBesidesTimes(JSON.stringify([{ ...list[0], name: 'x,"changedAt":6' }]), JSON.stringify(list))).toBe(false);
    expect(sameListBesidesTimes(null, "[]")).toBe(false);
  });
});

describe("the start page with a second tab (#3049)", () => {
  const KEY = "layerling.projects";
  const FOLDERS = "layerling.designFolders";
  const folder = (id: string, more = {}) => ({ id, name: id, parentId: null, createdAt: 1, ...more });
  const folders = () => (JSON.parse(localStorage.getItem(FOLDERS) ?? "[]") as DesignFolder[]);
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
    localStorage.setItem(FOLDERS, JSON.stringify([folder("f"), folder("g")]));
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
      if (key === KEY || key === FOLDERS) writes += 1;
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
    expect([...host.querySelectorAll(".project-card:not(.server-folder-card)")].length).toBe(1);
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

  it("a tab with an older layerling drops the time of a rename: its list stays, and the two do not write forever", async () => {
    await otherTab(KEY, JSON.stringify([design("a", { name: "Renamed", cardAt: 5 }), design("b")]));
    const stripped = JSON.stringify(stored().map(({ cardAt: _time, ...entry }) => entry));
    writes = 0;
    await otherTab(KEY, stripped);
    expect(writes).toBe(1);
    expect(localStorage.getItem(KEY)).toBe(stripped);
    await otherTab(FOLDERS, JSON.stringify([folder("f", { name: "Renamed", changedAt: 5 }), folder("g")]));
    writes = 0;
    await otherTab(FOLDERS, JSON.stringify([folder("f", { name: "Renamed" }), folder("g")]));
    expect(writes).toBe(1);
  });

  it("a folder the other tab's list lacks comes back, once, and a renamed one keeps its name", async () => {
    await otherTab(FOLDERS, JSON.stringify([folder("f", { name: "Renamed", changedAt: 5 }), folder("g"), folder("h")]));
    writes = 0;
    await otherTab(FOLDERS, JSON.stringify([folder("f"), folder("i")]));
    expect(folders().map((entry) => entry.name).sort()).toEqual(["Renamed", "g", "h", "i"]);
    expect(writes).toBe(2);
    expect(host.textContent).toContain("Renamed");
  });

  it("a folder deleted in the other tab stays deleted, and what is in it goes to the top level", async () => {
    await otherTab(FOLDERS, JSON.stringify([folder("f"), folder("g", { parentId: "f" })]));
    localStorage.setItem(`${DELETED_DESIGN_PREFIX}f`, String(Date.now()));
    await otherTab(FOLDERS, JSON.stringify([folder("f"), folder("g", { parentId: "f" })]));
    expect(folders()).toEqual([folder("g")]);
  });

  /* Antigravity's second round, gap 5b: a folder the other tab put into the deleted one went to the top level with that tab's next write. */
  it("deleting a folder moves out what another tab put in there meanwhile, and that tab's next list leaves it there", async () => {
    await otherTab(FOLDERS, JSON.stringify([folder("top"), folder("f", { parentId: "top", changedAt: 5 }), folder("g")]));
    // Written by the other tab, and this one has not heard of it yet.
    const theirs = [folder("top"), folder("f", { parentId: "top", changedAt: 5 }), folder("g", { parentId: "f", changedAt: 7 }), folder("new", { parentId: "f" })];
    localStorage.setItem(FOLDERS, JSON.stringify(theirs));
    const click = (find: () => HTMLElement | null | undefined) => act(async () => { find()!.click(); await new Promise((done) => setTimeout(done, 30)); });
    const cardOf = (name: string) => [...host.querySelectorAll(".local-folder-card")].find((entry) => entry.querySelector(".project-card-title")?.textContent === name);
    await click(() => cardOf("top")?.querySelector<HTMLElement>(".project-card-open"));
    await click(() => cardOf("f")?.querySelector<HTMLElement>(".project-menu-trigger"));
    await click(() => [...cardOf("f")!.querySelectorAll<HTMLElement>("[role=menuitem]")].at(-1));
    await click(() => document.querySelector<HTMLElement>(".dashboard-confirm-delete"));
    const parents = () => Object.fromEntries(folders().map((entry) => [entry.id, entry.parentId]));
    expect(parents()).toEqual({ top: null, g: "top", new: "top" });
    await otherTab(FOLDERS, JSON.stringify(theirs));
    expect(parents()).toEqual({ top: null, g: "top", new: "top" });
  });

  /* gp33-126 (Antigravity D2): what this tab has newer of a design is not taken back by another tab's older list. */
  const tied = (revision: string) => ({ fileName: "a.lyl", revision, path: "" });
  const one = (id = "a") => (JSON.parse(localStorage.getItem(KEY) ?? "[]") as Array<Record<string, unknown>>).find((entry) => entry.id === id)!;

  it("a list with an older state of a design does not take the newer one back, and the two are quiet after one write", async () => {
    await otherTab(KEY, JSON.stringify([design("a", { revision: 9, shapes: 4, placementElevation: 12 }), design("b")]));
    writes = 0;
    await otherTab(KEY, JSON.stringify([design("a", { revision: 5, shapes: 2 }), design("b", { name: "Renamed", cardAt: 7 })]));
    expect(one()).toMatchObject({ revision: 9, shapes: 4, placementElevation: 12 });
    expect(one("b").name).toBe("Renamed");
    // The other tab's write, and the one that puts the newer state back. Taken over there and sent again it changes nothing.
    expect(writes).toBe(2);
    await otherTab(KEY, localStorage.getItem(KEY)!);
    expect(writes).toBe(3);
  });

  it("a design put on the server stays tied to its file, whichever tab writes the list last", async () => {
    await otherTab(KEY, JSON.stringify([design("a", { sharedAt: 50, sharedProject: tied("r2"), name: "On the server" }), design("b", { sharedAt: 0 })]));
    await otherTab(KEY, JSON.stringify([design("a", { sharedAt: 0 }), design("b", { sharedAt: 0 })]));
    expect(one()).toMatchObject({ sharedProject: tied("r2"), name: "On the server", sharedAt: 50 });
    await otherTab(KEY, JSON.stringify([design("a", { sharedAt: 40, sharedProject: tied("r1") }), design("b", { sharedAt: 0 })]));
    expect(one().sharedProject).toEqual(tied("r2"));
    // Taken into the browser there, later: tied to nothing from now on.
    await otherTab(KEY, JSON.stringify([design("a", { sharedAt: 60 }), design("b", { sharedAt: 0 })]));
    expect(one().sharedProject).toBeUndefined();
  });

  it("a folder deleted here: a design another tab has just moved into it goes up into the folder it lay in, not to the top level", async () => {
    await otherTab(FOLDERS, JSON.stringify([folder("f"), folder("g"), folder("in", { parentId: "f" })]));
    await act(async () => {
      // Written by the other tab a moment ago: the design moved into "in", which lies in "g" by now. This tab has not heard of it.
      localStorage.setItem(KEY, JSON.stringify([design("a", { folderId: "in", cardAt: 9 }), design("b")]));
      localStorage.setItem(FOLDERS, JSON.stringify([folder("f"), folder("g"), folder("in", { parentId: "g", changedAt: 9 })]));
    });
    const card = (name: string) => [...host.querySelectorAll<HTMLElement>(".local-folder-card")].find((entry) => entry.getAttribute("title")?.split("\n")[0] === name)!;
    await act(async () => card("f").querySelector<HTMLButtonElement>("button")!.click());
    await act(async () => card("in").querySelector<HTMLButtonElement>(".project-menu-trigger")!.click());
    await act(async () => card("in").querySelector<HTMLButtonElement>("button.delete")!.click());
    await act(async () => {
      document.querySelector<HTMLButtonElement>("[aria-labelledby=delete-local-folder-title] .dashboard-confirm-delete")!.click();
      await new Promise((done) => setTimeout(done, 30));
    });
    expect(folders().map((entry) => entry.id).sort()).toEqual(["f", "g"]);
    expect(stored().find((entry) => entry.id === "a")?.folderId).toBe("g");
  });

  it("a tab with an older layerling says nothing of the time: the file it names is taken, as before, and nobody writes forever", async () => {
    await otherTab(KEY, JSON.stringify([design("a", { sharedAt: 50, sharedProject: tied("r2") }), design("b", { sharedAt: 0 })]));
    writes = 0;
    const older = JSON.stringify((JSON.parse(localStorage.getItem(KEY)!) as Array<Record<string, unknown>>)
      .map(({ sharedAt: _time, ...entry }) => (entry.id === "a" ? { ...entry, sharedProject: tied("r3") } : entry)));
    await otherTab(KEY, older);
    expect(one().sharedProject).toEqual(tied("r3"));
    expect(writes).toBe(1);
    expect(localStorage.getItem(KEY)).toBe(older);
  });
});

describe("two tabs that both change designs, with news on its way (gp33-126)", () => {
  type Design = Card & { revision: number; shapes: number; updatedAt: number; sharedAt?: number; sharedProject?: { fileName: string; revision: string } };
  /** The browser's small storage and the tabs on it; a tab hears of a write only when its turn comes. */
  function browser(first: Design[]) {
    let stored = JSON.stringify(first);
    let writes = 0;
    const tabs = [0, 1].map(() => ({ list: JSON.parse(stored) as Design[], known: stored, waiting: [] as string[], busy: false }));
    const read = () => JSON.parse(stored) as Design[];
    /** The effect that saves the list. */
    const save = (at: number) => {
      const tab = tabs[at];
      const storedById = new Map(read().map((entry) => [entry.id, entry]));
      const mine = tab.list.map((entry) => ({ ...mergedForStorage(entry, storedById.get(entry.id)) }));
      const next = JSON.stringify(mine);
      if (sameListBesidesTimes(tab.known, next)) return;
      stored = next;
      tab.known = next;
      tab.list = mine;
      writes += 1;
      tabs[1 - at].waiting.push(next);
    };
    const hear = (at: number) => {
      const tab = tabs[at];
      const heard = tab.waiting.shift();
      if (heard === undefined) return false;
      tab.known = stored;
      const listed = joinDesignLists(read(), JSON.parse(heard) as Design[], never);
      tab.list = joinDesignLists(listed, tab.list, never);
      save(at);
      return true;
    };
    return {
      tabs,
      change(at: number, id: string, how: (entry: Design) => Design, now: number) {
        const before = tabs[at].list;
        tabs[at].list = stampChangedCards(before, stampChangedFiles(before, before.map((entry) => (entry.id === id ? how(entry) : entry)), now), now);
        save(at);
      },
      hear,
      writes: () => writes,
      stored: read,
    };
  }
  const shown = (list: Design[]) => list.map((entry) => [entry.id, entry.name, entry.folderId ?? null, entry.revision, entry.shapes, entry.sharedProject?.revision ?? null]).sort();

  it("every last change is in both, and they become quiet", () => {
    let seed = 7;
    const random = (below: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return (seed >> 8) % below;
    };
    let most = 0;
    for (let round = 0; round < 3000; round += 1) {
      const here = browser(["a", "b", "c"].map((id) => ({ ...card(id), revision: 1, shapes: 1, updatedAt: 1, sharedAt: 0 })));
      const last: Record<string, { name: string; file: string | null; revision: number }> = { a: { name: "a", file: null, revision: 1 }, b: { name: "b", file: null, revision: 1 }, c: { name: "c", file: null, revision: 1 } };
      let now = 10;
      for (let step = 0; step < 12; step += 1) {
        const at = random(2);
        const id = "abc"[random(3)];
        now += 1;
        const what = random(5);
        if (what === 0) {
          here.change(at, id, (entry) => ({ ...entry, revision: now, shapes: now, updatedAt: now }), now);
          last[id].revision = now;
        } else if (what === 1) {
          here.change(at, id, (entry) => ({ ...entry, sharedProject: { fileName: `${id}.lyl`, revision: `r${now}` } }), now);
          last[id].file = `r${now}`;
        } else if (what === 2) {
          here.change(at, id, (entry) => ({ ...entry, sharedProject: undefined }), now);
          // Nothing changed in a tab that has not heard of the file: then it stays.
          last[id].file = here.tabs[at].list.find((entry) => entry.id === id)!.sharedAt === now ? null : last[id].file;
        } else here.hear(at);
      }
      const before = here.writes();
      let turns = 0;
      while ((here.hear(random(2)) || here.hear(0) || here.hear(1)) && turns < 60) turns += 1;
      expect(turns, `round ${round}`).toBeLessThan(60);
      most = Math.max(most, here.writes() - before);
      expect(shown(here.tabs[0].list), `round ${round}`).toEqual(shown(here.tabs[1].list));
      expect(shown(here.stored()), `round ${round}`).toEqual(shown(here.tabs[0].list));
      for (const entry of here.stored()) expect([entry.revision, entry.sharedProject?.revision ?? null], `round ${round} ${entry.id}`).toEqual([last[entry.id].revision, last[entry.id].file]);
    }
    expect(most).toBeLessThan(12);
  });
});
