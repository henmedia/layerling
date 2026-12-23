import { describe, expect, it } from "vitest";
import { searchCommands } from "@/lib/commandSearch";
import { guideFold, guidePrepare, guideRanges, guideSearch } from "@/lib/guideSearchCore";
import { pressedKey } from "@/lib/keyPressed";
import { MESSAGES_UK } from "@/lib/messages.uk";
import { normalizeObjectListQuery, shapeMatchesSearch } from "@/lib/objectListSearch";
import { matchRanges, matchSetting } from "@/lib/settingsSearch";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Ukrainian writes an apostrophe inside words (об’єкт, зв’язка, прив’язка). The texts carry the typographic one (’),
 * a Ukrainian keyboard types the straight one ('), phones the typographic one and some layouts the letter ʼ; many
 * people leave it out. ґ is a letter of its own to Unicode, but г to whoever types quickly.
 */
const APOSTROPHES = ["'", "’", "ʼ"];

describe("gp33-06: Ukrainian words with an apostrophe are found however they are typed", () => {
  const commands = (["editor.tool.bundle", "shape.hirth", "surfaceTexture.roofShakes", "export.title"] as const)
    .map((key) => ({ id: key, label: (MESSAGES_UK as Record<string, string>)[key] ?? "Експорт проєкту", group: "Зміна" }));
  const found = (query: string) => searchCommands(commands, query).map((command) => command.id);

  it("in the command search, the library and the settings", () => {
    for (const sign of [...APOSTROPHES, ""]) {
      expect(found(`зв${sign}язати`), sign).toEqual(["editor.tool.bundle"]);
      expect(found(`з${sign}єдн`), sign).toEqual(["shape.hirth"]);
      expect(matchSetting(`прив${sign}язка`, "Показувати, до чого діє прив’язка", []), sign).toEqual({ options: [] });
    }
    // The start of the word still finds it while it is being typed, and the second half alone too.
    expect(found("зв'")).toEqual(["editor.tool.bundle"]);
    expect(found("язати")).toEqual(["editor.tool.bundle"]);
    // "об’єкт" is one word: the halves are not looked for on their own ("обробка проєкту").
    expect(searchCommands([{ id: "x", label: "Обробка проєкту", group: "" }], "об'єкт")).toEqual([]);
  });

  it("with ґ typed as г and the other way round", () => {
    expect(found("гонт")).toEqual(["surfaceTexture.roofShakes"]);
    expect(found("ґонт")).toEqual(["surfaceTexture.roofShakes"]);
    expect(guideFold("Ґратки")).toBe("гратки");
  });

  it("marks the whole word in the settings", () => {
    const text = "Лінії прив’язки";
    const marked = (query: string) => matchRanges(query, text).map(([from, to]) => text.slice(from, to));
    expect(marked("прив'язки")).toEqual(["прив’язки"]);
    expect(marked("привязки")).toEqual(["прив’язки"]);
    expect(marked("прив")).toEqual(["прив"]);
  });

  it("leaves the apostrophes of other languages as word breaks", () => {
    const french = [{ id: "edge", label: "Arrondir l’arête", group: "Modifier" }];
    for (const query of ["arête", "l'arête", "l’arete"]) expect(searchCommands(french, query), query).toHaveLength(1);
  });

  it("in the guide, letter for letter so the marks stay in place", () => {
    const text = "Список об’єктів показує кожну зв’язку. Ґратка лежить на ґрунті.";
    const prepared = guidePrepare([{ c: "Вибір", h: "Список об’єктів", u: "/posibnyk/x.html#a", t: text }]);
    expect(guideFold(text)).toHaveLength(text.length);
    for (const sign of APOSTROPHES) {
      expect(guideSearch(prepared, `об${sign}єктів`), sign).toHaveLength(1);
      expect(guideSearch(prepared, `"об${sign}єктів"`), sign).toHaveLength(1);
      const [at] = guideRanges(guideFold(text), `зв${sign}язку`);
      expect(text.slice(at.at, at.at + at.len), sign).toBe("зв’язку");
    }
    expect(guideSearch(prepared, "гратка")).toHaveLength(1);
  });

  it("in the object list", () => {
    const shape = { kind: "group", name: "" } as unknown as WorkplaneShape;
    const labels = () => [MESSAGES_UK["shape.bundle"] ?? ""];
    for (const sign of APOSTROPHES) expect(shapeMatchesSearch(shape, normalizeObjectListQuery(` Зв${sign}язка `), labels), sign).toBe(true);
  });
});

describe("gp33-06: shortcuts on a Ukrainian keyboard", () => {
  it("take the letter of the key's place, і included", () => {
    expect(pressedKey({ key: "і", code: "KeyS" })).toBe("s");
    expect(pressedKey({ key: "І", code: "KeyS" })).toBe("s");
    expect(pressedKey({ key: "и", code: "KeyB" })).toBe("b");
    // ї, є and ґ stand beside the letters, on ], ' and \: they name no Latin letter.
    for (const [key, code] of [["ї", "BracketRight"], ["є", "Quote"], ["ґ", "Backslash"]]) expect(pressedKey({ key, code })).toBe(key);
  });
});
