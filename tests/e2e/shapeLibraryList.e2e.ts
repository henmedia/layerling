// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MyShapesSection } from "@/components/workplane/MyShapesSection";
import { ShapeLibraryList } from "@/components/workplane/ShapeLibraryList";
import { searchCustomShapes } from "@/lib/customShapeSearch";
import { forgetFavoriteToolsCache, moveFavoriteTool, setFavoriteTool } from "@/lib/favoriteTools";
import { setLanguage } from "@/lib/i18n";
import { libraryShapeAssets, shapeAssetMenuLabel, shapeAssetTileTitle } from "@/lib/shapeCatalog";
import { CLOSED_SECTIONS_STORAGE_KEY, HIDDEN_SECTIONS_STORAGE_KEY, MY_SHAPES_COLLAPSED_STORAGE_KEY, SHAPE_LIBRARY_SECTIONS, storeRecentShape } from "@/lib/shapeLibrarySections";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(async () => {
  window.localStorage.clear();
  forgetFavoriteToolsCache();
  await setLanguage("en", false);
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function mount(element: Parameters<Root["render"]>[0]) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(element));
  return container;
}

/** The library with a plain button per shape, and a stand-in for the custom shapes' section. */
function library() {
  return mount(createElement(ShapeLibraryList<(typeof libraryShapeAssets)[number]>, {
    shapes: libraryShapeAssets,
    label: (shape) => shapeAssetMenuLabel(shape).replace(/\s+/g, " "),
    renderTile: (shape) => createElement("button", { key: shape.id, type: "button", className: "shape-menu-item", "data-shape": shape.id }, shape.name),
    customShapes: createElement("section", { className: "custom-stand-in" }, "Custom shapes"),
  }));
}

const tiles = (panel: HTMLElement, scope = "") => [...panel.querySelectorAll<HTMLElement>(`${scope} [data-shape]`.trim())].map((tile) => tile.dataset.shape);
const section = (panel: HTMLElement, name: string) => panel.querySelector<HTMLElement>(`section[aria-label="${name}"]`);
const toggle = (panel: HTMLElement, name: string) => section(panel, name)!.querySelector<HTMLButtonElement>(".shape-library-toggle")!;
const searchFor = (panel: HTMLElement, text: string) => {
  const input = panel.querySelector<HTMLInputElement>(".shape-library-search input")!;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  return input;
};

describe("thread insert in the shape library (#1828)", () => {
  it("lists the thread insert under holes and finds it by search", () => {
    const panel = library();

    expect(tiles(section(panel, "Holes & cut-outs")!)).toContain("threadInsert");

    searchFor(panel, "Thread insert");

    expect(tiles(panel)).toContain("threadInsert");
    expect(section(panel, "Holes & cut-outs")).not.toBeNull();
  });
});

describe("the shape library in sections (#1170)", () => {
  it("shows every section open the first time, with its count, and each shape once", () => {
    const panel = library();
    const headings = [...panel.querySelectorAll(".shape-library-toggle")].map((button) => button.textContent);
    // The names in their order, each with the number of shapes its row in SHAPE_LIBRARY_SECTIONS names: a new shape
    // changes a number there, not here.
    const names = ["Basic shapes", "Vessels, tubes & transitions", "Holes & cut-outs", "Connections", "Enclosure parts", "Mechanics & moving parts",
      "3D printer and machine parts",
      "Systems & templates", "Wall-System", "Lettering & signs", "Decorative outlines", "Helpers", "Houses & building parts", "Building bricks",
      "Bricks: windows, doors, fences", "Bricks: gears, wheels", "Bricks: hinges", "Bricks: for your own shapes"];
    expect(SHAPE_LIBRARY_SECTIONS).toHaveLength(names.length);
    expect(headings).toEqual(names.map((name, index) => `${name}${SHAPE_LIBRARY_SECTIONS[index].shapes.length}`));
    expect([...panel.querySelectorAll(".shape-library-toggle")].every((button) => button.getAttribute("aria-expanded") === "true")).toBe(true);
    expect(tiles(panel)).toHaveLength(libraryShapeAssets.length);
    expect(new Set(tiles(panel)).size).toBe(libraryShapeAssets.length);
    expect(panel.querySelector(".custom-stand-in")).not.toBeNull();
    // Nothing put in yet: no "Recently used".
    expect(section(panel, "Recently used")).toBeNull();
    // The ruler is marked as a helper that is never exported.
    expect(section(panel, "Helpers")!.textContent).toContain("For measuring only, not exported.");
    expect(tiles(section(panel, "Helpers")!)).toEqual(["ruler"]);
  });

  it("keeps a folded section folded, also the next time the library opens", () => {
    let panel = library();
    act(() => toggle(panel, "Holes & cut-outs").click());
    expect(toggle(panel, "Holes & cut-outs").getAttribute("aria-expanded")).toBe("false");
    expect(tiles(section(panel, "Holes & cut-outs")!)).toEqual([]);
    expect(JSON.parse(window.localStorage.getItem(CLOSED_SECTIONS_STORAGE_KEY)!)).toEqual(["holes"]);
    act(() => root?.unmount());
    container?.remove();
    panel = library();
    expect(toggle(panel, "Holes & cut-outs").getAttribute("aria-expanded")).toBe("false");
    expect(toggle(panel, "Basic shapes").getAttribute("aria-expanded")).toBe("true");
  });

  it("folds all sections with one button and opens them all again (Discussion #2743)", () => {
    const panel = library();
    const button = () => panel.querySelector<HTMLButtonElement>('[data-testid="shape-library-fold-all"]')!;
    expect(button().textContent).toContain("Fold all");
    act(() => button().click());
    const toggles = () => [...panel.querySelectorAll<HTMLButtonElement>(".shape-library-toggle")];
    expect(toggles().length).toBeGreaterThan(5);
    expect(toggles().every((entry) => entry.getAttribute("aria-expanded") === "false")).toBe(true);
    expect(button().textContent).toContain("Open all");
    expect(JSON.parse(window.localStorage.getItem(CLOSED_SECTIONS_STORAGE_KEY)!)).toHaveLength(toggles().length);
    act(() => button().click());
    expect(toggles().every((entry) => entry.getAttribute("aria-expanded") === "true")).toBe(true);
    expect(JSON.parse(window.localStorage.getItem(CLOSED_SECTIONS_STORAGE_KEY)!)).toEqual([]);
  });

  it("hides the sections that are unticked in the chooser, keeps that, and still finds their shapes by search (Discussion #2743)", () => {
    let panel = library();
    const press = (id: string) => act(() => panel.querySelector<HTMLElement>(`[data-testid="${id}"]`)!.click());
    press("shape-library-choose");
    const chooser = panel.querySelector<HTMLElement>('[data-testid="shape-library-chooser"]')!;
    const choice = (name: string) => [...chooser.querySelectorAll<HTMLLabelElement>("label")].find((entry) => entry.textContent?.includes(name))!.querySelector<HTMLInputElement>("input")!;
    expect(choice("Holes & cut-outs").checked).toBe(true);
    act(() => choice("Holes & cut-outs").click());
    expect(choice("Holes & cut-outs").checked).toBe(false);
    expect(JSON.parse(window.localStorage.getItem(HIDDEN_SECTIONS_STORAGE_KEY)!)).toEqual(["holes"]);
    press("shape-library-choose-done");
    expect(section(panel, "Holes & cut-outs")).toBeNull();
    expect(section(panel, "Basic shapes")).not.toBeNull();
    expect(panel.querySelector('[data-testid="shape-library-hidden-note"]')!.textContent).toContain("Hidden sections: 1");
    // Kept for the next time the library opens.
    act(() => root?.unmount());
    container?.remove();
    panel = library();
    expect(section(panel, "Holes & cut-outs")).toBeNull();
    // A hidden section stays in the search.
    searchFor(panel, "USB");
    expect(tiles(panel)).toEqual(["port"]);
    act(() => panel.querySelector<HTMLButtonElement>(".shape-library-clear")!.click());
    // Show all.
    press("shape-library-choose");
    press("shape-library-show-all");
    press("shape-library-choose-done");
    expect(section(panel, "Holes & cut-outs")).not.toBeNull();
    expect(panel.querySelector('[data-testid="shape-library-hidden-note"]')).toBeNull();
    expect(JSON.parse(window.localStorage.getItem(HIDDEN_SECTIONS_STORAGE_KEY)!)).toEqual([]);
  });

  it("shows only the sections with a match while searching, open, and brings the folded ones back when cleared", () => {
    const panel = library();
    act(() => toggle(panel, "Holes & cut-outs").click());
    searchFor(panel, "USB");
    expect([...panel.querySelectorAll("section")].map((entry) => entry.getAttribute("aria-label"))).toEqual(["Holes & cut-outs"]);
    expect(section(panel, "Holes & cut-outs")!.textContent).toContain("1 of 7");
    expect(tiles(panel)).toEqual(["port"]);
    expect(panel.querySelector(".custom-stand-in")).toBeNull();
    act(() => panel.querySelector<HTMLButtonElement>(".shape-library-clear")!.click());
    expect(panel.querySelector<HTMLInputElement>(".shape-library-search input")!.value).toBe("");
    expect(toggle(panel, "Holes & cut-outs").getAttribute("aria-expanded")).toBe("false");
    expect(toggle(panel, "Connections").getAttribute("aria-expanded")).toBe("true");
    expect(panel.querySelector(".custom-stand-in")).not.toBeNull();
  });

  it("says so when nothing matches, and Escape empties the search", () => {
    const panel = library();
    const input = searchFor(panel, "xyzzy");
    expect(panel.querySelector(".shape-library-empty")!.textContent).toBe("No shapes found.");
    expect(tiles(panel)).toEqual([]);
    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => {
      input.dispatchEvent(escape);
    });
    expect(escape.defaultPrevented).toBe(true);
    expect(input.value).toBe("");
    expect(tiles(panel)).toHaveLength(libraryShapeAssets.length);
  });

  it("lists the last four shapes put in on top, newest first, also while the library stays open", () => {
    for (const id of ["box", "thread"]) storeRecentShape(id);
    const panel = library();
    expect(tiles(section(panel, "Recently used")!)).toEqual(["thread", "box"]);
    act(() => {
      for (const id of ["gear", "vase", "box"]) storeRecentShape(id);
    });
    expect(tiles(section(panel, "Recently used")!)).toEqual(["box", "vase", "gear", "thread"]);
    // While searching it stays out of the way, so a shape is not shown twice.
    searchFor(panel, "box");
    expect(section(panel, "Recently used")).toBeNull();
    expect(tiles(panel).filter((id) => id === "box")).toHaveLength(1);
  });

  it("puts the cursor in the search when it opens, but not on a touch screen (Discussion #1276)", () => {
    const original = window.matchMedia;
    try {
      window.matchMedia = ((query: string) => ({ matches: false, media: query })) as typeof window.matchMedia;
      let panel = library();
      expect(document.activeElement).toBe(panel.querySelector(".shape-library-search input"));
      act(() => root?.unmount());
      container?.remove();

      window.matchMedia = ((query: string) => ({ matches: query === "(pointer: coarse)", media: query })) as typeof window.matchMedia;
      panel = library();
      expect(document.activeElement).not.toBe(panel.querySelector(".shape-library-search input"));
    } finally {
      window.matchMedia = original;
    }
  });
});

describe("the custom shapes above the library (#1170)", () => {
  const props = {
    folders: [], serverAvailable: false, canSave: false, defaultName: "Shape",
    onInsert: () => {}, onSave: async () => true, onRename: () => {}, onDelete: () => {}, onMoveToServer: () => {}, onMoveToFolder: () => {},
    onCreateFolder: async () => null, onRenameFolder: async () => null, onDeleteFolder: () => {}, onBackup: () => {}, onLoad: () => {}, onShown: () => {}, onDragDone: () => {},
  };
  const empty = "Select one or more bodies and choose \"Save selection\". They wait here for every design.";

  it("is one folded line while it holds nothing, the explanation behind it", () => {
    const panel = mount(createElement(MyShapesSection, { ...props, shapes: [] }));
    const header = panel.querySelector<HTMLButtonElement>(".my-shapes-toggle")!;
    expect(header.getAttribute("aria-expanded")).toBe("false");
    expect(header.title).toBe(empty);
    expect(panel.textContent).not.toContain(empty);
    expect(panel.querySelector(".my-shapes-save-button")).not.toBeNull();
    act(() => header.click());
    expect(panel.textContent).toContain(empty);
    expect(window.localStorage.getItem("layerling.myShapesCollapsed")).toBe("false");
  });

  it("is open when it holds shapes, as before", () => {
    const panel = mount(createElement(MyShapesSection, { ...props, shapes: [{ id: "a", name: "Bracket", thumbnail: "", location: "browser", folderId: null }] }));
    expect(panel.querySelector(".my-shapes-toggle")!.getAttribute("aria-expanded")).toBe("true");
  });
});

describe("the custom shapes in the search and in order (Discussion #1537)", () => {
  const props = {
    serverAvailable: false, canSave: false, defaultName: "Shape",
    onInsert: () => {}, onSave: async () => true, onRename: () => {}, onDelete: () => {}, onMoveToServer: () => {}, onMoveToFolder: () => {},
    onCreateFolder: async () => null, onRenameFolder: async () => null, onDeleteFolder: () => {}, onBackup: () => {}, onLoad: () => {}, onShown: () => {}, onDragDone: () => {},
  };
  const entry = (id: string, name: string, folderId: string | null = null) => ({ id, name, thumbnail: "", location: "browser" as const, folderId });
  const shapes = [entry("c", "Sunflower", "f"), entry("a", "Zebra"), entry("b", "Anchor")];
  const folders = [{ id: "f", name: "Garden", location: "browser" as const, parentId: null }];
  const names = (panel: HTMLElement) => [...panel.querySelectorAll(".my-shapes-list .my-shape-tile-name, .my-shapes-list .shape-menu-item")].map((tile) => tile.textContent?.trim());

  const withCustom = () => mount(createElement(ShapeLibraryList<(typeof libraryShapeAssets)[number]>, {
    shapes: libraryShapeAssets,
    label: (shape) => shapeAssetMenuLabel(shape).replace(/\s+/g, " "),
    renderTile: (shape) => createElement("button", { key: shape.id, type: "button", className: "shape-menu-item", "data-shape": shape.id }, shape.name),
    customShapes: (query: string) => createElement(MyShapesSection, { ...props, shapes, folders, searchQuery: query }),
    countCustomMatches: (query: string) => searchCustomShapes(shapes, query).length,
  }));

  it("finds a custom shape by its name, also one inside a folder, and shows it above the library's matches", () => {
    const panel = withCustom();
    searchFor(panel, "sunflower");
    const mine = panel.querySelector<HTMLElement>(".my-shapes-search")!;
    expect(mine).not.toBeNull();
    expect(mine.textContent).toContain("Sunflower");
    expect(mine.textContent).not.toContain("Zebra");
    expect(panel.querySelector(".shape-library-empty")).toBeNull();
  });

  it("says No shapes found only when neither the custom shapes nor the library match", () => {
    const panel = withCustom();
    searchFor(panel, "qqqzzz");
    expect(panel.querySelector(".shape-library-empty")).not.toBeNull();
    expect(panel.querySelector(".my-shapes-search")).toBeNull();
    // A name only a custom shape has: the library has no match, the custom shape is shown, no "No shapes found".
    searchFor(panel, "anchor");
    expect(panel.querySelector(".shape-library-empty")).toBeNull();
    expect(panel.querySelector(".my-shapes-search")!.textContent).toContain("Anchor");
  });

  it("puts the shapes in order by name when asked, and remembers it", () => {
    const panel = mount(createElement(MyShapesSection, { ...props, shapes: [entry("a", "Zebra"), entry("b", "anchor"), entry("c", "Moth")], folders: [] }));
    const order = () => [...panel.querySelectorAll(".my-shapes-list [data-my-shape-id], .my-shapes-list .my-shape-tile")].map((tile) => tile.textContent);
    const saved = order().join("|");
    expect(saved.indexOf("Zebra")).toBeLessThan(saved.indexOf("anchor"));
    act(() => panel.querySelector<HTMLButtonElement>('button[aria-pressed="false"][title^="Sort the custom shapes by name"]')!.click());
    const sorted = order().join("|");
    expect(sorted.indexOf("anchor")).toBeLessThan(sorted.indexOf("Moth"));
    expect(sorted.indexOf("Moth")).toBeLessThan(sorted.indexOf("Zebra"));
    expect(window.localStorage.getItem("layerling.myShapesOrder")).toBe("name");
  });
});

describe("the building parts' tiles say how many parts they hold (Issue #2510)", () => {
  it("names each style's count and the 62 in all, in the interface's language", async () => {
    const cottage = libraryShapeAssets.find((shape) => shape.id === "archPart-cottage")!;
    expect(shapeAssetTileTitle(cottage)).toBe("English cottage: 8 parts in this style, 62 in all");
    expect(shapeAssetTileTitle(libraryShapeAssets.find((shape) => shape.id === "archPart")!)).toBe("Classic: 9 parts in this style, 62 in all");
    // Other shapes keep their plain name.
    const box = libraryShapeAssets.find((shape) => shape.kind === "box")!;
    expect(shapeAssetTileTitle(box)).toBe(shapeAssetMenuLabel(box).replace(/\s+/g, " "));
    await setLanguage("de", false);
    try {
      expect(shapeAssetTileTitle(cottage)).toMatch(/^.+: 8 Teile in diesem Stil, 62 insgesamt$/);
    } finally {
      await setLanguage("en", false);
    }
  });
});

describe("favorites section, folding and hiding top sections (Discussion #2809)", () => {
  const customProps = {
    serverAvailable: false, canSave: true, defaultName: "Shape",
    onInsert: () => {}, onSave: async () => true, onRename: () => {}, onDelete: () => {}, onMoveToServer: () => {}, onMoveToFolder: () => {},
    onCreateFolder: async () => null, onRenameFolder: async () => null, onDeleteFolder: () => {}, onBackup: () => {}, onLoad: () => {}, onShown: () => {}, onDragDone: () => {},
  };
  const customEntry = (id: string, name: string) => ({ id, name, thumbnail: "", location: "browser" as const, folderId: null });

  function mountFullLibrary(customList = [customEntry("c1", "Bracket")]) {
    return mount(createElement(ShapeLibraryList<(typeof libraryShapeAssets)[number]>, {
      shapes: libraryShapeAssets,
      label: (shape) => shapeAssetMenuLabel(shape).replace(/\s+/g, " "),
      renderTile: (shape) => createElement("button", { key: shape.id, type: "button", className: "shape-menu-item", "data-shape": shape.id }, shape.name),
      customShapes: (query: string) => createElement(MyShapesSection, { ...customProps, shapes: customList, folders: [], searchQuery: query }),
      countCustomMatches: (query: string) => searchCustomShapes(customList, query).length,
      customShapeEntries: customList,
    }));
  }

  it("shows favorite shapes after Recently used and before Basic shapes, in bar order, and updates live", () => {
    setFavoriteTool("fillet", true);
    let panel = library();
    // Non-shape favorites alone do not show the Favourites section.
    expect(section(panel, "Favourites")).toBeNull();

    act(() => {
      storeRecentShape("cylinder");
      setFavoriteTool("shape-gear", true);
      setFavoriteTool("shape-unknown", true);
      setFavoriteTool("shape-box", true);
    });
    const labels = [...panel.querySelectorAll("section")].map((entry) => entry.getAttribute("aria-label") ?? entry.className);
    expect(labels.indexOf("Recently used")).toBeLessThan(labels.indexOf("Favourites"));
    expect(labels.indexOf("Favourites")).toBeLessThan(labels.indexOf("Basic shapes"));
    expect(tiles(section(panel, "Favourites")!)).toEqual(["gear", "box"]);

    // Reordering and removing favorites updates the open library live.
    act(() => moveFavoriteTool("shape-box", -2));
    expect(tiles(section(panel, "Favourites")!)).toEqual(["box", "gear"]);
    act(() => {
      setFavoriteTool("shape-box", false);
      setFavoriteTool("shape-gear", false);
    });
    expect(section(panel, "Favourites")).toBeNull();
  });

  it("folds Recently used and Favourites with the same toggle and keeps that across reloads", () => {
    storeRecentShape("box");
    setFavoriteTool("shape-gear", true);
    let panel = library();
    act(() => {
      toggle(panel, "Recently used").click();
      toggle(panel, "Favourites").click();
    });
    expect(toggle(panel, "Recently used").getAttribute("aria-expanded")).toBe("false");
    expect(toggle(panel, "Favourites").getAttribute("aria-expanded")).toBe("false");
    expect(tiles(section(panel, "Recently used")!)).toEqual([]);
    expect(tiles(section(panel, "Favourites")!)).toEqual([]);
    expect(JSON.parse(window.localStorage.getItem(CLOSED_SECTIONS_STORAGE_KEY)!)).toEqual(["recent", "favorites"]);

    act(() => root?.unmount());
    container?.remove();
    panel = library();
    expect(toggle(panel, "Recently used").getAttribute("aria-expanded")).toBe("false");
    expect(toggle(panel, "Favourites").getAttribute("aria-expanded")).toBe("false");
  });

  it("hides Custom shapes, Recently used and Favourites in the chooser, keeps that, and still finds custom shapes in search", () => {
    storeRecentShape("box");
    setFavoriteTool("shape-gear", true);
    let panel = mountFullLibrary([customEntry("c1", "Bracket"), customEntry("c2", "Clip")]);
    const press = (id: string) => act(() => panel.querySelector<HTMLElement>(`[data-testid="${id}"]`)!.click());
    press("shape-library-choose");
    const chooser = panel.querySelector<HTMLElement>('[data-testid="shape-library-chooser"]')!;
    const labels = [...chooser.querySelectorAll<HTMLLabelElement>("label")].map((entry) => entry.textContent);
    expect(labels.slice(0, 4)).toEqual(["Custom shapes2", "Recently used1", "Favourites1", `Basic shapes${SHAPE_LIBRARY_SECTIONS[0].shapes.length}`]);

    const choice = (name: string) => [...chooser.querySelectorAll<HTMLLabelElement>("label")].find((entry) => entry.textContent?.includes(name))!.querySelector<HTMLInputElement>("input")!;
    act(() => {
      choice("Custom shapes").click();
      choice("Recently used").click();
      choice("Favourites").click();
    });
    press("shape-library-choose-done");
    expect(section(panel, "Custom shapes")).toBeNull();
    expect(section(panel, "Recently used")).toBeNull();
    expect(section(panel, "Favourites")).toBeNull();
    expect(panel.querySelector('[data-testid="shape-library-hidden-note"]')!.textContent).toContain("Hidden sections: 3");
    expect(JSON.parse(window.localStorage.getItem(HIDDEN_SECTIONS_STORAGE_KEY)!)).toEqual(["custom", "recent", "favorites"]);

    // Survives reload.
    act(() => root?.unmount());
    container?.remove();
    panel = mountFullLibrary([customEntry("c1", "Bracket"), customEntry("c2", "Clip")]);
    expect(section(panel, "Custom shapes")).toBeNull();
    expect(section(panel, "Recently used")).toBeNull();
    expect(section(panel, "Favourites")).toBeNull();

    // Hidden custom shapes are still found by search.
    searchFor(panel, "Bracket");
    expect(panel.querySelector(".my-shapes-search")!.textContent).toContain("Bracket");
    act(() => panel.querySelector<HTMLButtonElement>(".shape-library-clear")!.click());

    // Show all restores them.
    press("shape-library-choose");
    press("shape-library-show-all");
    press("shape-library-choose-done");
    expect(section(panel, "Custom shapes")).not.toBeNull();
    expect(section(panel, "Recently used")).not.toBeNull();
    expect(section(panel, "Favourites")).not.toBeNull();
    expect(panel.querySelector('[data-testid="shape-library-hidden-note"]')).toBeNull();
  });

  it("hides Custom shapes' button row only when folded by hand, keeping #1170 when empty and never toggled", () => {
    // Empty, never toggled: folded with buttons visible.
    let panel = mount(createElement(MyShapesSection, { ...customProps, shapes: [], folders: [] }));
    const header = () => panel.querySelector<HTMLButtonElement>(".my-shapes-toggle")!;
    expect(header().getAttribute("aria-expanded")).toBe("false");
    expect(panel.querySelector(".my-shapes-actions")).not.toBeNull();
    expect(panel.querySelector(".my-shapes-save-button")).not.toBeNull();

    // Open by hand, then fold by hand: button row is hidden.
    act(() => header().click());
    expect(header().getAttribute("aria-expanded")).toBe("true");
    expect(panel.querySelector(".my-shapes-actions")).not.toBeNull();
    act(() => header().click());
    expect(header().getAttribute("aria-expanded")).toBe("false");
    expect(panel.querySelector(".my-shapes-actions")).toBeNull();
    expect(window.localStorage.getItem(MY_SHAPES_COLLAPSED_STORAGE_KEY)).toBe("true");

    // Stays hidden across remount.
    act(() => root?.unmount());
    container?.remove();
    panel = mount(createElement(MyShapesSection, { ...customProps, shapes: [customEntry("c1", "Bracket")], folders: [] }));
    expect(header().getAttribute("aria-expanded")).toBe("false");
    expect(panel.querySelector(".my-shapes-actions")).toBeNull();

    // Opening brings the buttons back.
    act(() => header().click());
    expect(header().getAttribute("aria-expanded")).toBe("true");
    expect(panel.querySelector(".my-shapes-actions")).not.toBeNull();
  });

  it("folds and opens Recently used, Favourites and Custom shapes with Fold all / Open all as far as shown", () => {
    storeRecentShape("box");
    setFavoriteTool("shape-gear", true);
    const panel = mountFullLibrary([customEntry("c1", "Bracket")]);
    const foldAllBtn = () => panel.querySelector<HTMLButtonElement>('[data-testid="shape-library-fold-all"]')!;
    const customToggle = () => panel.querySelector<HTMLButtonElement>(".my-shapes-toggle")!;

    expect(foldAllBtn().textContent).toContain("Fold all");
    expect(customToggle().getAttribute("aria-expanded")).toBe("true");

    act(() => foldAllBtn().click());
    expect(foldAllBtn().textContent).toContain("Open all");
    expect(toggle(panel, "Recently used").getAttribute("aria-expanded")).toBe("false");
    expect(toggle(panel, "Favourites").getAttribute("aria-expanded")).toBe("false");
    expect(customToggle().getAttribute("aria-expanded")).toBe("false");
    expect(panel.querySelector(".my-shapes-actions")).toBeNull();

    act(() => foldAllBtn().click());
    expect(foldAllBtn().textContent).toContain("Fold all");
    expect(toggle(panel, "Recently used").getAttribute("aria-expanded")).toBe("true");
    expect(toggle(panel, "Favourites").getAttribute("aria-expanded")).toBe("true");
    expect(customToggle().getAttribute("aria-expanded")).toBe("true");
    expect(panel.querySelector(".my-shapes-actions")).not.toBeNull();
  });
});
