// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ShortcutsModal } from "@/components/workplane/ShortcutsModal";
import { SurfacePatternPicker } from "@/components/workplane/SurfacePatternPicker";
import { foldTyped, searchWords } from "@/lib/commandSearch";
import { CUSTOM_SHORTCUTS_STORAGE_KEY, forgetCustomShortcutsCache, setCustomShortcutCommandSource, writeCustomShortcuts } from "@/lib/customShortcuts";
import { designMatchesQuery, designQuery, nameMatchesQuery } from "@/lib/designSearch";
import { setLanguage } from "@/lib/i18n";
import { MESSAGES_UK } from "@/lib/messages.uk";
import { normalizeObjectListQuery, shapeMatchesSearch } from "@/lib/objectListSearch";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/*
 * Cross-read of gp33-06: the pattern picker, the object list and the shortcuts window folded the apostrophe but neither
 * ґ nor an apostrophe left out, and the start page's search folded nothing. All of them use foldTyped now.
 */
const uk = MESSAGES_UK as Record<string, string>;

describe("gp33-06: one folding for every search", () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;
  const mount = (element: Parameters<Root["render"]>[0]) => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root!.render(element));
  };
  const type = (input: HTMLInputElement, text: string) => act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });

  beforeEach(() => setLanguage("uk"));
  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    container = null;
    root = null;
    setLanguage("en");
    window.localStorage.removeItem(CUSTOM_SHORTCUTS_STORAGE_KEY);
    forgetCustomShortcutsCache();
  });

  it("the surface patterns: ґ typed as г, the apostrophe in any form or left out", () => {
    mount(createElement(SurfacePatternPicker, { value: "bricks", onChange: () => {} }));
    act(() => container!.querySelector<HTMLButtonElement>(".pattern-picker-trigger")!.click());
    const found = (query: string) => {
      type(container!.querySelector<HTMLInputElement>(".pattern-picker-search input")!, query);
      return [...container!.querySelectorAll("[role=option]")].map((tile) => tile.textContent);
    };
    const everything = found("").length;
    for (const [query, key] of [["кінцугі", "surfaceTexture.cracks"], ["вязання", "surfaceTexture.knit"], ["в'язання", "surfaceTexture.knit"], ["в'", "surfaceTexture.knit"]]) {
      expect(found(query), query).toContain(uk[key]);
      expect(found(query).length, query).toBeLessThan(everything);
    }
  });

  it("the shortcuts window, its own rows and the keys of your own", () => {
    setCustomShortcutCommandSource(() => [{ id: "lattice", label: "Ґратка зі зв’язком", group: "Зміна", enabled: true, run: () => {} }]);
    writeCustomShortcuts({ lattice: { combo: "K", label: "Ґратка зі зв’язком" } });
    mount(createElement(ShortcutsModal, { sketchMode: false, onClose: () => {} }));
    const input = container!.querySelector<HTMLInputElement>(".shortcuts-search-input")!;
    const rows = () => [...container!.querySelectorAll(".shortcuts-modal-body .shortcuts-row dt")].map((row) => row.textContent ?? "");
    const all = rows();
    const withApostrophe = all.filter((row) => /\p{Script=Cyrillic}’\p{Script=Cyrillic}/u.test(row));
    expect(withApostrophe.length).toBeGreaterThan(0);
    for (const row of withApostrophe) {
      const word = row.split(/\s+/).find((entry) => /\p{Script=Cyrillic}’\p{Script=Cyrillic}/u.test(entry))!.replace(/[^\p{L}’]/gu, "");
      for (const sign of ["", "'", "ʼ"]) {
        type(input, word.replace("’", sign));
        expect(rows(), word.replace("’", sign)).toContain(row);
      }
    }
    for (const query of ["гратка", "звязком", "ґратка зв'язком"]) {
      type(input, query);
      expect(container!.textContent, query).toContain("Ґратка зі зв’язком");
    }
    type(input, "решітка немає");
    expect(container!.textContent).not.toContain("Ґратка зі зв’язком");
  });

  it("the object list", () => {
    const shape = { kind: "group", name: "" } as unknown as WorkplaneShape;
    const found = (query: string, name: string) => shapeMatchesSearch(shape, normalizeObjectListQuery(query), () => [name]);
    expect(found("гратка", "Ґратка")).toBe(true);
    expect(found("ґратка", "Гратка")).toBe(true);
    for (const query of ["звязка", "зв'язка", "зв'", "звʼ", "зв"]) expect(found(query, "Зв’язка"), query).toBe(true);
    expect(found("звезда", "Зв’язка")).toBe(false);
  });

  it("the start page: names, descriptions and folders", () => {
    const design = { name: "Об’єкт 3", description: "для ґанку" };
    for (const query of [" обєкт ", "об'єкт", "Об’єкт", "обʼєкт", "ганку", "ґанку"]) expect(designMatchesQuery(design, designQuery(query)), query).toBe(true);
    expect(designMatchesQuery(design, designQuery("проєкт"))).toBe(false);
    expect(designMatchesQuery({ name: "Box" }, designQuery("ганку"))).toBe(false);
    expect(nameMatchesQuery("Ґрунт", designQuery("грунт"))).toBe(true);
    expect(designQuery("   ")).toBe("");
  });

  it("leaves every other word as it was", () => {
    for (const text of ["l'arête", "dell'asse", "rock'n'roll", "Größe", "Größe 3'", "'Куб", "円柱", "أسطوانة", "גליל", "5' 3\""]) expect(foldTyped(text), text).toBe(text);
    // A quotation in Russian loses its closing mark on both sides, so it is still found.
    expect(foldTyped("'Куб' 2")).toBe("'Куб 2");
    expect(foldTyped("'Куб'")).toBe("'Куб");
    expect(searchWords("l’arête")).toEqual(["l", "arete"]);
    expect(searchWords("об’єкт")).toEqual(["обєкт"]);
  });
});
