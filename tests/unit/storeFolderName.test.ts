import { describe, expect, it } from "vitest";
import { storeFolderMoveProblem, storeFolderMoveTargets, storeFolderNameProblem, suggestStoreFolderName } from "@/lib/storeFolderName";

const existing = ["Halter", "Ersatzteile"];

describe("storeFolderNameProblem", () => {
  it("accepts an ordinary name", () => {
    expect(storeFolderNameProblem("Klemmen", existing)).toBeNull();
    expect(storeFolderNameProblem("  Klemmen  ", existing)).toBeNull();
  });

  it("refuses nothing at all", () => {
    expect(storeFolderNameProblem("", existing)).toBe("empty");
    expect(storeFolderNameProblem("   ", existing)).toBe("empty");
    expect(storeFolderNameProblem(".", existing)).toBe("empty");
    expect(storeFolderNameProblem("..", existing)).toBe("empty");
  });

  it("refuses a leading dot, which would hide the folder", () => {
    expect(storeFolderNameProblem(".versteckt", existing)).toBe("start");
  });

  it("refuses the characters a path is built from", () => {
    // The same set store.php rejects - a name that needs repairing is not one
    // we would have written.
    for (const character of ["<", ">", ":", "\"", "|", "?", "*", "/", "\\"]) {
      expect(storeFolderNameProblem(`Halt${character}er`, existing)).toBe("chars");
    }
    expect(storeFolderNameProblem("Halter\u0007", existing)).toBe("chars");
    expect(storeFolderNameProblem("x".repeat(81), existing)).toBe("chars");
  });

  it("refuses a name that is already there, whatever its case", () => {
    expect(storeFolderNameProblem("Halter", existing)).toBe("taken");
    expect(storeFolderNameProblem("halter", existing)).toBe("taken");
  });
});

describe("suggestStoreFolderName", () => {
  it("offers the plain name while it is free", () => {
    expect(suggestStoreFolderName("Neuer Ordner", existing)).toBe("Neuer Ordner");
  });

  it("counts up past the names that are taken", () => {
    expect(suggestStoreFolderName("Halter", existing)).toBe("Halter 2");
    expect(suggestStoreFolderName("Halter", ["Halter", "Halter 2", "halter 3"])).toBe("Halter 4");
  });

  it("still finds a free name when the first 99 are taken", () => {
    const taken = ["Halter", ...Array.from({ length: 98 }, (_, index) => `Halter ${index + 2}`)];
    expect(suggestStoreFolderName("Halter", taken)).toBe("Halter 100");
  });

  it("keeps the number within the length limit, without cutting an emoji in two", () => {
    const long = "a".repeat(80);
    expect(suggestStoreFolderName(long, [long])).toBe(`${"a".repeat(78)} 2`);
    expect(suggestStoreFolderName(long, [long, `${"a".repeat(78)} 2`])).toBe(`${"a".repeat(78)} 3`);
    const emoji = `${"a".repeat(77)}\u{1F600}b`;
    const suggested = suggestStoreFolderName(emoji, [emoji]);
    expect(suggested).toBe(`${"a".repeat(77)} 2`);
    expect(storeFolderNameProblem(suggested, [emoji])).toBeNull();
  });
});

describe("storeFolderMoveProblem", () => {
  it("accepts another folder or the root when the folder is nested", () => {
    expect(storeFolderMoveProblem("Halter", "Ersatzteile")).toBeNull();
    expect(storeFolderMoveProblem("Halter/Klein", "")).toBeNull();
    expect(storeFolderMoveProblem("Halter/Klein", "Ersatzteile/Boxen")).toBeNull();
  });

  it("refuses the store root and the top-level Custom shapes folder", () => {
    expect(storeFolderMoveProblem("", "Halter")).toBe("root");
    expect(storeFolderMoveProblem("Custom shapes", "Halter")).toBe("shapes");
    expect(storeFolderMoveProblem("Custom shapes/Brackets", "Custom shapes/Archive")).toBeNull();
  });

  it("refuses moving a folder into itself or one of its own subfolders", () => {
    expect(storeFolderMoveProblem("Halter", "Halter")).toBe("self");
    expect(storeFolderMoveProblem("Halter", "Halter/Klein")).toBe("self");
    expect(storeFolderMoveProblem("Halter/Klein", "Halter/Klein/Tief")).toBe("self");
    // A sibling whose name merely starts with the same prefix is allowed.
    expect(storeFolderMoveProblem("Halter", "Halterungen")).toBeNull();
  });

  it("refuses the folder that already holds it", () => {
    expect(storeFolderMoveProblem("Halter", "")).toBe("same");
    expect(storeFolderMoveProblem("Halter/Klein", "Halter")).toBe("same");
  });
});

describe("storeFolderMoveTargets", () => {
  const tree = ["Archiv", "Halter", "Halter/Klein", "Halter/Klein/Tief", "Halterungen"];

  it("lists the root first, excludes the folder itself and its subfolders, and marks the current parent", () => {
    expect(storeFolderMoveTargets("Halter", tree)).toEqual([
      { path: "", name: "", depth: 0, current: true },
      { path: "Archiv", name: "Archiv", depth: 1, current: false },
      { path: "Halterungen", name: "Halterungen", depth: 1, current: false },
    ]);
    expect(storeFolderMoveTargets("Halter/Klein", tree)).toEqual([
      { path: "", name: "", depth: 0, current: false },
      { path: "Archiv", name: "Archiv", depth: 1, current: false },
      { path: "Halter", name: "Halter", depth: 1, current: true },
      { path: "Halterungen", name: "Halterungen", depth: 1, current: false },
    ]);
  });
});
