// The tests of shapeLibrarySections.part1.test.ts to part4.test.ts, which share them out via partOfTests.ts.
import { describe, expect } from "vitest";
import { itOfPart } from "./partOfTests";
const it = itOfPart([1, 15, 22, 29]);
import { setLanguage } from "@/lib/i18n";
import { LANGUAGES } from "@/lib/languages";
import { libraryShapeAssets, shapeAssetMenuLabel } from "@/lib/shapeCatalog";
import {
  CLOSED_SECTIONS_STORAGE_KEY,
  HIDDEN_SECTIONS_STORAGE_KEY,
  MY_SHAPES_COLLAPSED_STORAGE_KEY,
  RECENT_SHAPE_LIMIT,
  SHAPE_LIBRARY_SECTIONS,
  customRecentShapeId,
  customRecentShapeKey,
  normalizeRecentShapes,
  readClosedSections,
  readHiddenSections,
  readMyShapesCollapsed,
  rememberRecentShape,
  resolveFavoriteShapes,
  resolveRecentShapes,
  searchShapeLibrary,
  shapeLibrarySections,
} from "@/lib/shapeLibrarySections";

const label = (shape: (typeof libraryShapeAssets)[number]) => shapeAssetMenuLabel(shape).replace(/\s+/g, " ");
const sections = shapeLibrarySections(libraryShapeAssets);
const search = (query: string) => searchShapeLibrary(sections, query, label);
const found = (query: string) => search(query).flatMap((section) => section.shapes.map((shape) => shape.id));

describe("the shape library's sections (#1170)", () => {
  it("puts every shape of the library into exactly one section, and the counts add up", () => {
    const ids = sections.flatMap((section) => section.shapes.map((shape) => shape.id));
    expect(ids).toHaveLength(libraryShapeAssets.length);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual(libraryShapeAssets.map((shape) => shape.id).sort());
    // No shape waits in "More shapes": a new one of the catalogue is given its section in SHAPE_LIBRARY_SECTIONS.
    expect(sections.map((section) => section.id)).not.toContain("other");
    // Each section shows as many shapes as its row in SHAPE_LIBRARY_SECTIONS names: none of them is missing from the
    // catalogue. The numbers themselves are not written here, so a new shape needs its row there and nothing in this test.
    expect(Object.fromEntries(sections.map((section) => [section.id, section.shapes.length]))).toEqual(
      Object.fromEntries(SHAPE_LIBRARY_SECTIONS.map((section) => [section.id, section.shapes.length])),
    );
    expect(sections.map((section) => section.id)).toEqual(SHAPE_LIBRARY_SECTIONS.map((section) => section.id));
  });

  it("names only shapes of the library, each once", () => {
    const named = SHAPE_LIBRARY_SECTIONS.flatMap((section) => section.shapes);
    expect(new Set(named).size).toBe(named.length);
    const library = new Set(libraryShapeAssets.map((shape) => shape.id));
    expect(named.filter((id) => !library.has(id))).toEqual([]);
  });

  it("puts a shape no section names at the end, under More shapes", () => {
    const withNew = shapeLibrarySections([...libraryShapeAssets.filter((shape) => ["box", "roundedBox", "cylinder"].includes(shape.id)), { id: "newShape", name: "New shape" }]);
    expect(withNew.map((section) => section.id)).toEqual(["basic", "other"]);
    expect(withNew.at(-1)?.shapes.map((shape) => shape.id)).toEqual(["newShape"]);
  });

  it("leaves out the sections a shorter list has no shape for", () => {
    const short = shapeLibrarySections(libraryShapeAssets.filter((shape) => ["box", "text", "ruler"].includes(shape.id)));
    expect(short.map((section) => [section.id, section.shapes.length])).toEqual([["basic", 1], ["lettering", 1], ["helpers", 1]]);
  });
});

describe("searching the shape library (#1170)", () => {
  it("finds the port opening by USB, through the words of the command search", () => {
    setLanguage("en", false);
    expect(search("USB")).toEqual([expect.objectContaining({ id: "holes", total: 8, shapes: [expect.objectContaining({ id: "port" })] })]);
  });

  it("shows what really matches for a word with several meanings: pipe is the cylinder, the tube and the pipe clamp", () => {
    setLanguage("en", false);
    expect(found("pipe")).toEqual(["cylinder", "tube", "pipeFitting", "pipeClamp"]);
  });

  it("finds by the name in the current language, by German words and by the English name in any language", async () => {
    await setLanguage("fr", false);
    // "Charnière", the hinge's French name, typed without its accent; no search word of the command search has it.
    // The building bricks' hinge plates are "Plaque charnière" in French.
    expect(found("charniere")).toEqual(["hinge", "brick-hinge", "brick-hingeWide"]);
    expect(found("ressort")).toEqual(["spring"]);
    // The building bricks' gears are found by their English name too.
    expect(found("gear")).toEqual(["gear", "wormGearSet", "brick-gear", "brick-gearMedium", "brick-gearLarge"]);
    // The building bricks' gutter by its English name as well; its beams and the crank are gone (Discussion #1865), "beam" is the profile bar (Discussion #3039).
    expect(found("beam")).toEqual(["profileBar"]);
    expect(found("crank")).toEqual([]);
    expect(found("gutter")).toEqual(["brick-gutter"]);
    expect([...found("Gewinde")].sort()).toEqual(["thread", "threadInsert"]); // the thread insert is found by "Gewinde" too, through its keywords
    await setLanguage("en", false);
    expect(found("charniere")).toEqual([]);
  });

  // One test per language: all in one took 47 s of its 60 on a busy computer.
  it.each(LANGUAGES)("finds every shape by its name in %s, whatever script it is written in", async (language) => {
    await setLanguage(language, false);
    const missing = libraryShapeAssets.filter((shape) => !found(label(shape)).includes(shape.id)).map(label);
    await setLanguage("en", false);
    expect(missing).toEqual([]);
  }, 60_000);

  it("finds a shape by its Japanese name, also from a part of it and from kana typed in hiragana", async () => {
    await setLanguage("ja", false);
    expect(found("円柱")).toContain("cylinder");
    expect(found("歯車")).toContain("gear");
    expect(found("xyzzy")).toEqual([]);
    const tile = (id: string) => label(libraryShapeAssets.find((shape) => shape.id === id)!);
    // Whatever the catalogue calls the sphere: its first two characters are enough, and none of them finds everything.
    expect(found(tile("sphere").slice(0, 2))).toContain("sphere");
    expect(found(tile("sphere").slice(0, 2)).length).toBeLessThan(libraryShapeAssets.length);
    await setLanguage("en", false);
  });

  it("finds a shape by its own words, not by the name of its section, and nothing for a word no shape has", async () => {
    await setLanguage("de", false);
    // The German section "Gefäße, Rohre & Übergänge" holds the vase too; "rohr" finds the tubes, the cylinder, the pipe clamp (Rohrschelle) and the channel for a light tube only.
    expect(found("rohr")).toEqual(["cylinder", "tube", "bentTube", "pipeFitting", "pipeClamp", "tubeHolder"]);
    await setLanguage("en", false);
    expect(search("xyzzy")).toEqual([]);
    expect(search("   ")).toHaveLength(sections.length);
    expect(search("   ").map((section) => section.shapes.length)).toEqual(sections.map((section) => section.shapes.length));
  });

  it("needs every word: a ruler is found by measure, and not by measure and gear", () => {
    setLanguage("en", false);
    expect(found("measure")).toEqual(["ruler"]);
    expect(found("measure gear")).toEqual([]);
  });
});

describe("recently used shapes (#1170, #2664)", () => {
  it("keeps the last four distinct shapes put in, newest first", () => {
    let recent: string[] = [];
    for (const id of ["box", "cylinder", "box", "thread", "gear", "vase", "thread"]) recent = rememberRecentShape(recent, id);
    expect(recent).toEqual(["thread", "vase", "gear", "box"]);
    expect(recent).toHaveLength(RECENT_SHAPE_LIMIT);
  });

  it("mixes custom shapes with library shapes, dedupes and keeps the limit", () => {
    const bracket = customRecentShapeKey("my-bracket");
    const clip = customRecentShapeKey("my-clip");
    let recent: string[] = [];
    for (const id of ["box", bracket, "cylinder", clip, bracket, "gear", "vase"]) {
      recent = rememberRecentShape(recent, id);
    }
    expect(recent).toEqual(["vase", "gear", bracket, clip]);
    expect(recent).toHaveLength(RECENT_SHAPE_LIMIT);
  });

  it("keeps custom keys intact when reading stored recent shapes, maps merged library ids, dedupes and trims", () => {
    expect(customRecentShapeId("custom:abc")).toBe("abc");
    expect(customRecentShapeId("custom:")).toBeNull();
    expect(customRecentShapeId("box")).toBeNull();

    const stored = [
      "custom:vesaPlate100",
      "vesaPlate100",
      "vesaPlate75",
      "custom:",
      "",
      42,
      "custom:vesaPlate100",
      "custom:server:clips/Clip.lyl",
      "box",
      "cylinder",
    ];
    expect(normalizeRecentShapes(stored)).toEqual([
      "custom:vesaPlate100",
      "vesaPlate75",
      "custom:server:clips/Clip.lyl",
      "box",
    ]);
    expect(normalizeRecentShapes("not-an-array")).toEqual([]);
  });

  it("resolves custom and library entries without id clashes, keeps renamed custom shapes and drops deleted or unknown ones", () => {
    const lib = [
      { id: "box", name: "Box" },
      { id: "cylinder", name: "Cylinder" },
    ];
    const custom = [
      { id: "box", name: "My custom box" },
      { id: "abc-123", name: "Bracket v2" },
    ];
    const recentIds = [
      "custom:abc-123",
      "box",
      "custom:deleted-shape",
      "unknown-lib-shape",
      "custom:box",
    ];
    const resolved = resolveRecentShapes(recentIds, lib, custom);
    expect(resolved).toEqual([
      { kind: "custom", key: "custom:abc-123", shape: { id: "abc-123", name: "Bracket v2" } },
      { kind: "library", key: "box", shape: { id: "box", name: "Box" } },
      { kind: "custom", key: "custom:box", shape: { id: "box", name: "My custom box" } },
    ]);
    // Without custom shapes (e.g. another browser or after deletion), custom entries drop out silently.
    expect(resolveRecentShapes(recentIds, lib, [])).toEqual([
      { kind: "library", key: "box", shape: { id: "box", name: "Box" } },
    ]);
  });
});

describe("favorite shapes and section storage (Discussion #2809)", () => {
  it("resolves favorite library shapes in the favorites bar's order, maps merged ids and drops tools or unknown ids", () => {
    const resolved = resolveFavoriteShapes(
      ["fillet", "shape-gear", "export", "shape-unknown", "shape-vesaPlate100", "shape-threadInsert", "shape-magnetPocket", "shape-box", "shape-vesaPlate75"],
      libraryShapeAssets,
    );
    expect(resolved.map((shape) => shape.id)).toEqual(["gear", "vesaPlate75", "box"]);
  });

  it("keeps recent, favorites and custom in hidden/closed storage across reloads and drops unknown ids", () => {
    const store = new Map<string, string>();
    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        localStorage: {
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => { store.set(key, value); },
        },
      },
    });
    try {
      store.set(CLOSED_SECTIONS_STORAGE_KEY, JSON.stringify(["recent", "favorites", "holes", "custom", "unknown"]));
      expect(readClosedSections()).toEqual(["recent", "favorites", "holes"]);

      store.set(HIDDEN_SECTIONS_STORAGE_KEY, JSON.stringify(["custom", "recent", "favorites", "basic", "unknown"]));
      expect(readHiddenSections()).toEqual(["custom", "recent", "favorites", "basic"]);

      expect(readMyShapesCollapsed()).toBeNull();
      store.set(MY_SHAPES_COLLAPSED_STORAGE_KEY, "true");
      expect(readMyShapesCollapsed()).toBe(true);
      store.set(MY_SHAPES_COLLAPSED_STORAGE_KEY, "false");
      expect(readMyShapesCollapsed()).toBe(false);
    } finally {
      Object.defineProperty(globalThis, "window", { configurable: true, value: originalWindow });
    }
  });
});
