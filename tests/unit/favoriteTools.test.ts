// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FavoriteContextMenu, FavoritesRibbonGroup } from "@/components/workplane/FavoritesBar";
import {
  clearFavoriteTools,
  favoriteColumns,
  FAVORITE_TOOLS_STORAGE_KEY,
  forgetFavoriteToolsCache,
  MAX_FAVORITES,
  moveFavoriteId,
  moveFavoriteIdTo,
  moveFavoriteTool,
  normalizeFavoriteTools,
  readFavoriteTools,
  setFavoriteTool,
  setFavoritesColumns,
  setFavoritesFloating,
  subscribeFavoriteTools,
} from "@/lib/favoriteTools";
import { parseSettingsFile, SETTINGS_FILE_FORMAT } from "@/lib/settingsFile";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeEach(() => {
  window.localStorage.clear();
  forgetFavoriteToolsCache();
});

describe("favourites (Discussion #2327)", () => {
  it("keeps ids once each, in their order, and brings the rest into range", () => {
    expect(normalizeFavoriteTools({ ids: ["fillet", " chamfer ", "fillet", "", 7, "x".repeat(121)], floating: "yes", columns: -3, collapsed: true }))
      .toEqual({ ids: ["fillet", "chamfer"], floating: false, columns: 0, collapsed: true });
    expect(normalizeFavoriteTools(["export", "shape-box"]).ids).toEqual(["export", "shape-box"]);
    expect(normalizeFavoriteTools(null)).toEqual({ ids: [], floating: false, columns: 0, collapsed: false });
    expect(normalizeFavoriteTools({ ids: Array.from({ length: 60 }, (_, index) => `tool-${index}`) }).ids).toHaveLength(MAX_FAVORITES);
    expect(normalizeFavoriteTools({ columns: 2.6 }).columns).toBe(3);
  });

  it("adds at the end, takes out, moves and remembers in this browser", () => {
    const heard: number[] = [];
    const stop = subscribeFavoriteTools(() => heard.push(1));
    setFavoriteTool("fillet", true);
    setFavoriteTool("export", true);
    setFavoriteTool("fillet", true);
    setFavoriteTool("shape-box", true);
    expect(readFavoriteTools().ids).toEqual(["fillet", "export", "shape-box"]);
    moveFavoriteTool("shape-box", -1);
    expect(readFavoriteTools().ids).toEqual(["fillet", "shape-box", "export"]);
    moveFavoriteTool("fillet", -1);
    expect(readFavoriteTools().ids).toEqual(["fillet", "shape-box", "export"]);
    setFavoriteTool("shape-box", false);
    setFavoritesFloating(true);
    setFavoritesColumns(1);
    forgetFavoriteToolsCache();
    expect(readFavoriteTools()).toEqual({ ids: ["fillet", "export"], floating: true, columns: 1, collapsed: false });
    clearFavoriteTools();
    expect(readFavoriteTools().ids).toEqual([]);
    stop();
    expect(heard.length).toBeGreaterThan(5);
  });

  it("forgets the storage entry once nothing is chosen", () => {
    setFavoriteTool("fillet", true);
    expect(window.localStorage.getItem(FAVORITE_TOOLS_STORAGE_KEY)).not.toBeNull();
    setFavoriteTool("fillet", false);
    expect(window.localStorage.getItem(FAVORITE_TOOLS_STORAGE_KEY)).toBeNull();
  });

  it("moves an id to a place, and counts columns from one to all in a row", () => {
    expect(moveFavoriteId(["a", "b", "c"], "c", -2)).toEqual(["c", "a", "b"]);
    expect(moveFavoriteId(["a", "b", "c"], "x", 1)).toEqual(["a", "b", "c"]);
    expect(moveFavoriteIdTo(["a", "b", "c", "d"], "a", 2)).toEqual(["b", "c", "a", "d"]);
    expect(moveFavoriteIdTo(["a", "b", "c"], "b", 99)).toEqual(["a", "c", "b"]);
    expect(favoriteColumns(0, 6)).toBe(6);
    expect(favoriteColumns(1, 6)).toBe(1);
    expect(favoriteColumns(9, 6)).toBe(6);
    expect(favoriteColumns(0, 0)).toBe(1);
  });

  it("comes in from a settings file, and a file from before them leaves them alone", () => {
    const withFavorites = parseSettingsFile(JSON.stringify({ format: SETTINGS_FILE_FORMAT, version: 1, workspace: {}, browser: { favoriteTools: { ids: ["hollow", "hollow"], floating: true } } }));
    expect(withFavorites!.browser.favoriteTools).toEqual({ ids: ["hollow"], floating: true, columns: 0, collapsed: false });
    const older = parseSettingsFile(JSON.stringify({ format: SETTINGS_FILE_FORMAT, version: 1, workspace: {}, browser: { theme: "dark" } }));
    expect(older!.browser.favoriteTools).toBeUndefined();
  });
});

describe("favourites in the editor (Discussion #2327)", () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    document.body.innerHTML = "";
  });

  it("offers to add a button that is not a favourite, and to take out, move and float one that is", () => {
    const closed: number[] = [];
    const onClose = () => closed.push(1);
    act(() => root.render(createElement(FavoriteContextMenu, { menu: { id: "fillet", label: "Fillet", x: 10, y: 10, inBar: false }, favorites: readFavoriteTools(), onClose })));
    const items = () => [...document.querySelectorAll<HTMLButtonElement>(".favorite-context-menu button")];
    expect(items()).toHaveLength(1);
    act(() => items()[0].click());
    expect(readFavoriteTools().ids).toEqual(["fillet"]);
    expect(closed).toHaveLength(1);
    setFavoriteTool("export", true);
    act(() => root.render(createElement(FavoriteContextMenu, { menu: { id: "export", label: "Export", x: 10, y: 10, inBar: true }, favorites: readFavoriteTools(), onClose })));
    // Remove, move left (allowed), move right (the last one: not), float.
    expect(items().map((item) => item.disabled)).toEqual([false, false, true, false]);
    act(() => items()[1].click());
    expect(readFavoriteTools().ids).toEqual(["export", "fillet"]);
    act(() => root.render(createElement(FavoriteContextMenu, { menu: { id: "export", label: "Export", x: 10, y: 10, inBar: true }, favorites: readFavoriteTools(), onClose })));
    act(() => items()[3].click());
    expect(readFavoriteTools().floating).toBe(true);
  });

  it("draws the group with its buttons and a button that lets it float", () => {
    const items = [
      { id: "fillet", label: "Fillet", group: "edgesWalls", node: createElement("button", { "data-favorite-id": "fillet" }, "F") },
      { id: "export", label: "Export", group: "manage", node: createElement("button", { "data-favorite-id": "export" }, "E") },
    ];
    act(() => root.render(createElement(FavoritesRibbonGroup, { items, foldBox: null, sectionProps: { "data-collapse": "20" } })));
    const section = host.querySelector<HTMLElement>(".favorites-section");
    expect(section?.dataset.group).toBe("favorites");
    expect(section?.dataset.collapse).toBe("20");
    expect([...host.querySelectorAll<HTMLElement>("[data-favorite-slot]")].map((slot) => slot.dataset.favoriteSlot)).toEqual(["fillet", "export"]);
    act(() => host.querySelector<HTMLButtonElement>(".favorites-float-button")!.click());
    expect(readFavoriteTools().floating).toBe(true);
  });
});
